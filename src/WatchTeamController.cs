using System.Globalization;
using System.Text;
using System.Text.Json;
using Jellyfin.Data;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Entities.TV;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.MediaEncoding;
using MediaBrowser.Controller.Session;
using MediaBrowser.Model.Session;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using JUser = Jellyfin.Database.Implementations.Entities.User;

namespace Jellyfin.Plugin.WatchTeam;

public record NameBody(string? Name);

public record UserBody(Guid UserId);

public record SharingBody(bool On);

public record ChatBody(string? Text);

public record ControlBody(bool Playing);

public record StreamBody(string? PlaySessionId, double Position, bool Playing, double Rate, double[]? Durations);

[ApiController]
[Authorize]
[Route("WatchTeam")]
public class WatchTeamController : ControllerBase
{
    private const int MaxSegments = 50000;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly TeamStore _store;
    private readonly IUserManager _users;
    private readonly ILibraryManager _library;
    private readonly ISessionManager _sessions;
    private readonly ITranscodeManager _transcodes;

    public WatchTeamController(TeamStore store, IUserManager users, ILibraryManager library, ISessionManager sessions, ITranscodeManager transcodes)
    {
        _store = store;
        _users = users;
        _library = library;
        _sessions = sessions;
        _transcodes = transcodes;
    }

    private Guid Me => Guid.TryParse(Claim("Jellyfin-UserId"), out Guid id) ? id : Guid.Empty;

    private string DeviceId => Claim("Jellyfin-DeviceId") ?? string.Empty;

    [HttpGet("client.js")]
    [AllowAnonymous]
    public ActionResult ClientScript() => Script("watchteam.js");

    [HttpGet("hls.js")]
    [AllowAnonymous]
    public ActionResult HlsScript() => Script("hls.light.min.js");

    /// <summary>Everything the caller may see. "watching" marks the caller as a viewer of that team.</summary>
    [HttpGet("State")]
    public async Task<ActionResult> State([FromQuery] Guid? watching)
    {
        JUser? me = _users.GetUserById(Me);
        if (me == null)
        {
            return Unauthorized();
        }

        // A team they are not in counts as not watching.
        Guid? watched = watching is Guid w ? _store.Get(w, me.Id)?.Id ?? Guid.Empty : null;
        if (_store.Seen(DeviceId, me.Id, watched))
        {
            foreach (Team t in _store.For(me.Id).Where(t => t.Has(me.Id)))
            {
                await Notify(t, exceptDevice: DeviceId).ConfigureAwait(false);
            }
        }

        List<Team> teams = _store.For(me.Id).Where(t => _users.GetUserById(t.OwnerId) != null).ToList();
        return Result(new
        {
            now = Ms(_store.Now()),
            me = me.Id.ToString("N"),
            teams = teams.Where(t => t.Has(me.Id)).Select(t => Describe(t, me)),
            invites = teams.Where(t => t.Invited.Contains(me.Id)).Select(t => new { id = t.Id, name = t.Name, owner = Person(t.OwnerId) })
        });
    }

    /// <summary>People who can be invited.</summary>
    [HttpGet("Users")]
    public ActionResult Users() => Result(_users.GetUsers()
        .Where(u => u.Id != Me && !u.HasPermission(PermissionKind.IsDisabled))
        .OrderBy(u => u.Username, StringComparer.OrdinalIgnoreCase)
        .Select(u => Person(u.Id)));

    [HttpPost("Teams")]
    public ActionResult Create([FromBody] NameBody body)
    {
        JUser? me = _users.GetUserById(Me);
        if (me == null)
        {
            return Unauthorized();
        }

        string name = Clean(body.Name, 40);
        _store.Create(me.Id, name.Length > 0 ? name : me.Username + "'s team");
        return NoContent();
    }

    [HttpDelete("Teams/{id}")]
    public Task<ActionResult> Delete(Guid id) => Change(id, () => _store.Delete(id, Me));

    [HttpPost("Teams/{id}/Invite")]
    public Task<ActionResult> Invite(Guid id, [FromBody] UserBody body) => Change(id, () => _users.GetUserById(body.UserId) != null && _store.Invite(id, Me, body.UserId));

    [HttpPost("Teams/{id}/Accept")]
    public Task<ActionResult> Accept(Guid id) => Change(id, () => _store.Accept(id, Me));

    [HttpPost("Teams/{id}/Remove")]
    public Task<ActionResult> Remove(Guid id, [FromBody] UserBody body) => Change(id, () => _store.Remove(id, Me, body.UserId));

    [HttpPost("Teams/{id}/Leave")]
    public Task<ActionResult> Leave(Guid id) => Change(id, () => _store.Remove(id, Me, Me));

    [HttpPost("Teams/{id}/Sharing")]
    public Task<ActionResult> Sharing(Guid id, [FromBody] SharingBody body) => Change(id, () => _store.SetSharing(id, Me, body.On));

    [HttpPost("Teams/{id}/Chat")]
    public Task<ActionResult> Chat(Guid id, [FromBody] ChatBody body) => Change(id, () =>
    {
        string text = Clean(body.Text, 500);
        if (text.Length == 0 || _store.Get(id, Me) == null)
        {
            return false;
        }

        _store.Say(id, Me, text);
        return true;
    });

    /// <summary>Pause or resume for the whole team, by driving the owner's own player.</summary>
    [HttpPost("Teams/{id}/Control")]
    public async Task<ActionResult> Control(Guid id, [FromBody] ControlBody body)
    {
        Team? team = _store.Get(id, Me);
        LiveStream? stream = team == null ? null : _store.Stream(id);
        SessionInfo? owner = stream == null ? null : SessionOf(team!.OwnerId, stream.DeviceId);
        if (owner == null)
        {
            return NotFound();
        }

        await _sessions.SendPlaystateCommand(
            string.Empty,
            owner.Id,
            new PlaystateRequest { Command = body.Playing ? PlaystateCommand.Unpause : PlaystateCommand.Pause },
            CancellationToken.None).ConfigureAwait(false);
        _store.Say(id, Me, body.Playing ? "resumed" : "paused", system: true);
        await Notify(team!).ConfigureAwait(false);
        return NoContent();
    }

    /// <summary>The owner's player reports where it is. 409 means "send it again with the segment durations".</summary>
    [HttpPost("Teams/{id}/Stream")]
    public async Task<ActionResult> Stream(Guid id, [FromBody] StreamBody body)
    {
        Team? team = _store.Get(id, Me);
        if (team == null || team.OwnerId != Me || !team.Sharing)
        {
            return NotFound();
        }

        if (string.IsNullOrEmpty(body.PlaySessionId) || !double.IsFinite(body.Position) || body.Position < 0 || body.Rate is not (> 0 and <= 4))
        {
            return BadRequest();
        }

        LiveStream? old = _store.Stream(id);
        if (old != null && old.DeviceId != DeviceId && _store.Now() - old.At < TimeSpan.FromSeconds(15))
        {
            return Conflict(); // Already sharing from another device.
        }

        TranscodingJob? job = _transcodes.GetTranscodingJob(body.PlaySessionId);
        LiveStream? next = old?.PlaySessionId == body.PlaySessionId ? old : null;
        if (next == null)
        {
            // The item comes from the server's own transcode, never from the caller, so the access check
            // members go through always matches what they are actually sent.
            if (job?.Path == null || job.DeviceId != DeviceId || !Guid.TryParse(job.MediaSource?.Id, out Guid itemId)
                || _library.GetItemById<BaseItem>(itemId, Me) == null
                || body.Durations is not { Length: > 0 and <= MaxSegments } durations
                || durations.Any(d => !double.IsFinite(d) || d < 0 || d > 600))
            {
                return Conflict();
            }

            next = new LiveStream(body.PlaySessionId, DeviceId, itemId, Path.ChangeExtension(job.Path, null), durations);
        }

        int? subtitle = SessionOf(Me, DeviceId)?.PlayState?.SubtitleStreamIndex;
        if (job?.MediaSource != null)
        {
            // Picture subtitles are already burned into the video.
            subtitle = job.MediaSource.MediaStreams.FirstOrDefault(s => s.Index == subtitle && s.IsTextSubtitleStream)?.Index;
        }

        bool changed = _store.SetStream(id, next with { Position = body.Position, Playing = body.Playing, Rate = body.Rate, Subtitle = subtitle, At = _store.Now() });
        if (changed)
        {
            await Notify(team).ConfigureAwait(false);
        }

        return NoContent();
    }

    [HttpDelete("Teams/{id}/Stream")]
    public Task<ActionResult> StopStream(Guid id) => Change(id, () =>
    {
        // Only the device that is sharing may stop it.
        if (_store.Get(id, Me)?.OwnerId != Me || _store.Stream(id)?.DeviceId != DeviceId)
        {
            return false;
        }

        _store.Stop(id);
        return true;
    });

    [HttpGet("Teams/{id}/hls/{session}/main.m3u8")]
    public ActionResult Playlist(Guid id, string session)
    {
        LiveStream? stream = Watchable(id, session);
        if (stream == null)
        {
            return NotFound();
        }

        // Safari's own player cannot send headers, so it passes the token in the URL like Jellyfin's streams do.
        string? key = Request.Query["ApiKey"];
        string query = string.IsNullOrEmpty(key) ? string.Empty : "?ApiKey=" + Uri.EscapeDataString(key);
        StringBuilder text = new("#EXTM3U\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-VERSION:7\n#EXT-X-MEDIA-SEQUENCE:0\n");
        text.Append(CultureInfo.InvariantCulture, $"#EXT-X-TARGETDURATION:{Math.Ceiling(stream.Durations.Max())}\n#EXT-X-MAP:URI=\"init.mp4{query}\"\n");
        for (int i = 0; i < stream.Durations.Length; i++)
        {
            text.Append(CultureInfo.InvariantCulture, $"#EXTINF:{stream.Durations[i]:F6},\n{i}.mp4{query}\n");
        }

        return Content(text.Append("#EXT-X-ENDLIST\n").ToString(), "application/vnd.apple.mpegurl");
    }

    [HttpGet("Teams/{id}/hls/{session}/init.mp4")]
    public Task<ActionResult> Init(Guid id, string session, CancellationToken cancel) => Segment(id, session, -1, cancel);

    /// <summary>
    /// Hands out a piece the owner's transcode already wrote. Waits if it is not there yet, and never
    /// starts a transcode itself.
    /// </summary>
    [HttpGet("Teams/{id}/hls/{session}/{number:int:min(0)}.mp4")]
    public async Task<ActionResult> Segment(Guid id, string session, int number, CancellationToken cancel)
    {
        for (int i = 0; i < 150; i++)
        {
            LiveStream? stream = Watchable(id, session);
            if (stream == null || number >= stream.Durations.Length)
            {
                return NotFound();
            }

            FileInfo file = new(Piece(stream, number));
            if (file.Exists && file.Length > 0 && IsComplete(stream, number, file))
            {
                return PhysicalFile(file.FullName, "video/mp4");
            }

            await Task.Delay(100, cancel).ConfigureAwait(false);
        }

        return NotFound();
    }

    private static string Piece(LiveStream stream, int number) => stream.BasePath + number.ToString(CultureInfo.InvariantCulture) + ".mp4";

    private bool IsComplete(LiveStream stream, int number, FileInfo file)
    {
        // A seek can make ffmpeg write over an old piece, so one that changed just now is not ready either.
        bool settled = Math.Abs((DateTime.UtcNow - file.LastWriteTimeUtc).TotalSeconds) > 0.4;
        return settled && (number < 0
            || System.IO.File.Exists(Piece(stream, number + 1))
            || _transcodes.GetTranscodingJob(stream.PlaySessionId)?.HasExited == true);
    }

    private LiveStream? Watchable(Guid id, string session)
    {
        LiveStream? stream = _store.Get(id, Me) == null ? null : _store.Stream(id);
        return stream != null && stream.PlaySessionId == session && _library.GetItemById<BaseItem>(stream.ItemId, Me) != null ? stream : null;
    }

    private object Describe(Team team, JUser me)
    {
        bool owner = team.OwnerId == me.Id;
        LiveStream? stream = _store.Stream(team.Id);
        BaseItem? item = stream == null ? null : _library.GetItemById<BaseItem>(stream.ItemId, me.Id);
        return new
        {
            id = team.Id,
            name = team.Name,
            isOwner = owner,
            sharing = team.Sharing,
            owner = Person(team.OwnerId),
            members = team.Members.Select(Person).Where(p => p != null),
            invited = owner ? team.Invited.Select(Person).Where(p => p != null) : null,
            viewers = _store.Viewers(team.Id).Select(Person).Where(p => p != null),
            chat = _store.Chat(team.Id).Select(c => new { id = c.Id, user = Person(c.UserId), text = c.Text, system = c.System, at = Ms(c.At) }),
            // Titles the caller's account may not open are never named.
            stream = stream == null ? null : new
            {
                id = stream.PlaySessionId,
                allowed = item != null,
                itemId = item?.Id.ToString("N"),
                title = item is Episode ep ? ep.SeriesName : item?.Name,
                subtitle = item is Episode e ? $"S{e.ParentIndexNumber} E{e.IndexNumber} · {e.Name}" : item?.ProductionYear?.ToString(CultureInfo.InvariantCulture),
                duration = stream.Durations.Sum(),
                position = stream.Position,
                playing = stream.Playing,
                rate = stream.Rate,
                at = Ms(stream.At),
                textTrack = item == null ? null : stream.Subtitle
            }
        };
    }

    private object? Person(Guid id)
    {
        JUser? user = _users.GetUserById(id);
        return user == null ? null : new { id = user.Id.ToString("N"), name = user.Username, image = user.ProfileImage != null };
    }

    private async Task<ActionResult> Change(Guid id, Func<bool> change)
    {
        // Read before and after, so people who were just removed hear about it too.
        List<Team> before = _store.For(Me).Where(t => t.Id == id).ToList();
        if (!change())
        {
            return NotFound();
        }

        foreach (Team team in before)
        {
            Team? after = _store.For(team.OwnerId).Find(t => t.Id == id);
            team.Invited.AddRange(after?.Invited ?? new());
            await Notify(team).ConfigureAwait(false);
        }

        return NoContent();
    }

    /// <summary>
    /// Tells the team's web clients to fetch their state again. It carries no content, and only goes to
    /// devices running this plugin's script, so native apps never see it.
    /// </summary>
    private Task Notify(Team team, string? exceptDevice = null)
    {
        var people = team.Members.Concat(team.Invited).Append(team.OwnerId).ToHashSet();
        return Task.WhenAll(_store.DevicesOf(people).Where(d => d != exceptDevice).Select(async device =>
        {
            try
            {
                await _sessions.SendMessageToUserDeviceSessions(device, SessionMessageType.GeneralCommand, new { Name = "WatchTeam", Arguments = new { } }, CancellationToken.None).ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is not OutOfMemoryException)
            {
                // A closed tab. It catches up by polling when it returns.
            }
        }));
    }

    private SessionInfo? SessionOf(Guid user, string device) => _sessions.Sessions.FirstOrDefault(s => s.UserId == user && s.DeviceId == device);

    private string? Claim(string type) => User.Claims.FirstOrDefault(c => c.Type == type)?.Value;

    private static string Clean(string? text, int max)
    {
        text = (text ?? string.Empty).Trim();
        return text.Length > max ? text[..max] : text;
    }

    private static long Ms(DateTime utc) => new DateTimeOffset(utc).ToUnixTimeMilliseconds();

    private ActionResult Result(object? body)
    {
        Response.Headers.CacheControl = "no-store";
        return Content(JsonSerializer.Serialize(body, Json), "application/json");
    }

    private ActionResult Script(string name)
    {
        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return File(typeof(Plugin).Assembly.GetManifestResourceStream("Jellyfin.Plugin.WatchTeam.web." + name)!, "text/javascript; charset=utf-8");
    }
}
