using System.Globalization;
using System.Text;
using System.Text.Json;
using Jellyfin.Data;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Api;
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

public record MutedBody(bool Muted);

public record SignalBody(string? To, string? Data);

/// <summary>With an ItemId the owner plays that original file in PR1ME. Without one it is the transcode PlaySessionId.</summary>
public record StreamBody(string? PlaySessionId, double Position, bool Playing, double Rate, double[]? Durations, Guid? ItemId = null);

/// <summary>A browser member's transcode of the original file that the owner plays in PR1ME.</summary>
public record CopyBody(string? Stream, string? PlaySessionId, double[]? Durations, int? Subtitle);

[ApiController]
[Authorize]
[Route("WatchTeam")]
public class WatchTeamController : ControllerBase
{
    private const int MaxSegments = 50000;
    private const string AppClient = "PR1ME";
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // Asked for once per request: a long chat names the same few people again and again.
    private readonly Dictionary<Guid, object?> _people = new();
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

    private static PluginConfiguration Config => Plugin.Instance!.Configuration;

    /// <summary>
    /// Nobody (empty) for API keys, for users the admin hid the plugin from, and for PR1ME when the admin
    /// switched it off there, so every check below refuses them.
    /// </summary>
    private Guid Me => Guid.TryParse(Claim("Jellyfin-UserId"), out Guid id) && !Config.Hides(id) && (Config.AppEnabled || Claim("Jellyfin-Client") != AppClient) ? id : Guid.Empty;

    private JUser? Caller => Me == Guid.Empty ? null : _users.GetUserById(Me);

    private string DeviceId => Claim("Jellyfin-DeviceId") ?? string.Empty;

    [HttpGet("client.js")]
    [AllowAnonymous]
    public ActionResult ClientScript() => Script("watchteam.js");

    [HttpGet("hls.js")]
    [AllowAnonymous]
    public ActionResult HlsScript() => Script("hls.light.min.js");

    /// <summary>
    /// Everything the caller may see. "watching" marks the caller as a viewer of that team, and "voice"
    /// keeps their place in the voice chat.
    /// </summary>
    [HttpGet("State")]
    public async Task<ActionResult> State([FromQuery] Guid? watching, [FromQuery] string? voice)
    {
        JUser? me = Caller;
        if (me == null)
        {
            return Result(new { now = Ms(_store.Now()), hidden = true, teams = Array.Empty<object>(), invites = Array.Empty<object>() });
        }

        if (voice != null)
        {
            _store.MyVoice(voice, me.Id, DeviceId);
        }

        // A team they are not in counts as not watching.
        Guid? watched = watching is Guid w ? _store.Get(w, me.Id)?.Id ?? Guid.Empty : null;
        var (left, joined) = _store.Seen(DeviceId, me.Id, watched);
        foreach (var (id, text) in new[] { (left, "stopped watching"), (joined, "joined the watch") })
        {
            if (id is Guid changed && _store.Get(changed, me.Id) is Team t)
            {
                if (_store.Stream(changed) != null)
                {
                    _store.Say(changed, me.Id, text, system: true);
                }

                await Notify(t, exceptDevice: DeviceId).ConfigureAwait(false);
            }
        }

        List<Team> teams = _store.For(me.Id).Where(t => Person(t.OwnerId) != null).ToList();
        return Result(new
        {
            now = Ms(_store.Now()),
            me = me.Id.ToString("N"),
            voice = Config.VoiceEnabled,
            maxBitrate = (int)(Math.Clamp(Config.MaxMbps, 1, 100) * 1_000_000),
            appHosts = true, // tells PR1ME that this version takes owners who play the original file
            appMaxMbps = Config.AppMaxMbps,
            teams = teams.Where(t => t.Has(me.Id)).Select(t => Describe(t, me)),
            invites = teams.Where(t => t.Invited.Contains(me.Id)).Select(t => new { id = t.Id, name = t.Name, owner = Person(t.OwnerId) })
        });
    }

    /// <summary>People who can be invited.</summary>
    [HttpGet("Users")]
    public ActionResult Users() => Me == Guid.Empty ? NotFound() : Result(_users.GetUsers()
        .Where(u => u.Id != Me && !u.HasPermission(PermissionKind.IsDisabled) && !Config.Hides(u.Id))
        .OrderBy(u => u.Username, StringComparer.OrdinalIgnoreCase)
        .Select(u => Person(u.Id)));

    /// <summary>Every team, for the settings page. Chat stays private to the team.</summary>
    [HttpGet("Admin/Teams")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult AdminTeams()
    {
        string Name(Guid id) => _users.GetUserById(id)?.Username ?? "deleted user";
        return Result(_store.All().OrderBy(t => t.Name, StringComparer.OrdinalIgnoreCase).Select(t => new
        {
            id = t.Id,
            name = t.Name,
            owner = Name(t.OwnerId),
            members = t.Members.Select(Name),
            invited = t.Invited.Count,
            live = _store.Stream(t.Id) != null
        }));
    }

    [HttpDelete("Admin/Teams/{id}")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult> AdminDelete(Guid id)
    {
        Team? team = _store.All().Find(t => t.Id == id);
        if (team == null || !_store.Delete(id, null))
        {
            return NotFound();
        }

        await Notify(team).ConfigureAwait(false);
        return NoContent();
    }

    [HttpPost("Teams")]
    public ActionResult Create([FromBody] NameBody body)
    {
        JUser? me = Caller;
        if (me == null)
        {
            return NotFound();
        }

        string name = Clean(body.Name, 40);
        _store.Create(me.Id, name.Length > 0 ? name : me.Username + "'s team");
        return NoContent();
    }

    [HttpDelete("Teams/{id}")]
    public Task<ActionResult> Delete(Guid id) => Change(id, () => _store.Delete(id, Me));

    [HttpPost("Teams/{id}/Invite")]
    public Task<ActionResult> Invite(Guid id, [FromBody] UserBody body) => Change(id, () => Person(body.UserId) != null && _store.Invite(id, Me, body.UserId));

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

    /// <summary>Joins the voice chat. The caller then connects to each peer in the answer.</summary>
    [HttpPost("Teams/{id}/Voice")]
    public async Task<ActionResult> JoinVoice(Guid id)
    {
        Team? team = _store.Get(id, Me);
        if (team == null || !Config.VoiceEnabled)
        {
            return NotFound();
        }

        VoicePeer? me = _store.JoinVoice(id, Me, DeviceId);
        if (me == null)
        {
            return Conflict(); // Full.
        }

        List<object> ice = new();
        if (Config.StunServer.Length > 0)
        {
            ice.Add(new { urls = Config.StunServer });
        }

        if (Config.TurnServer.Length > 0)
        {
            ice.Add(new { urls = Config.TurnServer, username = Config.TurnUser, credential = Config.TurnPassword });
        }

        await Notify(team, exceptDevice: DeviceId).ConfigureAwait(false);
        return Result(new { peer = me.Id, ice, peers = _store.Voice(id).Where(v => v.Id != me.Id).Select(v => v.Id) });
    }

    [HttpPost("Voice/{peer}/Muted")]
    public Task<ActionResult> Mute(string peer, [FromBody] MutedBody body) => ChangeVoice(_store.MyVoice(peer, Me, DeviceId, body.Muted));

    [HttpDelete("Voice/{peer}")]
    public Task<ActionResult> LeaveVoice(string peer)
    {
        VoicePeer? me = _store.MyVoice(peer, Me, DeviceId);
        if (me != null)
        {
            _store.LeaveVoice(me);
        }

        return ChangeVoice(me);
    }

    /// <summary>Passes a connection offer or answer to one other person in the same voice chat.</summary>
    [HttpPost("Voice/{peer}/Signal")]
    public async Task<ActionResult> Signal(string peer, [FromBody] SignalBody body)
    {
        VoicePeer? me = _store.MyVoice(peer, Me, DeviceId);
        VoicePeer? to = me == null || !Config.VoiceEnabled ? null : _store.Voice(me.Team).Find(v => v.Id == body.To);
        if (to == null || body.Data is not { Length: > 0 and <= 20000 })
        {
            return NotFound();
        }

        await Push(to.DeviceId, new { From = me!.Id, To = to.Id, Voice = body.Data }).ConfigureAwait(false);
        return NoContent();
    }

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

        bool direct = body.ItemId != null;
        TranscodingJob? job = direct ? null : _transcodes.GetTranscodingJob(body.PlaySessionId);
        LiveStream? next = old?.PlaySessionId == body.PlaySessionId && (old.DirectSeconds != null) == direct && (!direct || old.ItemId == body.ItemId) ? old : null;
        if (next == null && direct)
        {
            if (body.PlaySessionId.Length > 64)
            {
                return BadRequest();
            }

            BaseItem? item = _library.GetItemById<BaseItem>(body.ItemId!.Value, Me);
            if (item == null)
            {
                return NotFound();
            }

            if (!FitsApp(item))
            {
                return StatusCode(413);
            }

            next = new LiveStream(body.PlaySessionId, DeviceId, item.Id, string.Empty, Array.Empty<double>())
            {
                DirectSeconds = TimeSpan.FromTicks(item.RunTimeTicks ?? 0).TotalSeconds
            };
        }
        else if (next == null)
        {
            // The item comes from the server's own transcode, never from the caller, so the access check
            // members go through always matches what they are actually sent.
            next = FromTranscode(body.PlaySessionId, body.Durations);
            if (next == null)
            {
                return Conflict();
            }
        }

        // In PR1ME everyone picks their own subtitles.
        int? subtitle = direct ? null : SessionOf(Me, DeviceId)?.PlayState?.SubtitleStreamIndex;
        if (job?.MediaSource != null)
        {
            subtitle = TextSubtitle(job, subtitle);
        }

        bool changed = _store.SetStream(id, next with { Position = body.Position, Playing = body.Playing, Rate = body.Rate, Subtitle = subtitle, At = _store.Now() });
        if (changed)
        {
            await Notify(team).ConfigureAwait(false);
        }

        return NoContent();
    }

    /// <summary>
    /// The owner plays the original file in PR1ME, which browsers can't. The first browser member to join
    /// has the server transcode it and offers that here; the others then watch the same pieces.
    /// 409 means another browser was first, or "send it again with the segment durations".
    /// </summary>
    [HttpPost("Teams/{id}/Copy")]
    public async Task<ActionResult> OfferCopy(Guid id, [FromBody] CopyBody body)
    {
        Team? team = _store.Get(id, Me);
        LiveStream? stream = team == null ? null : _store.Stream(id);
        if (stream?.DirectSeconds == null || stream.PlaySessionId != body.Stream || string.IsNullOrEmpty(body.PlaySessionId))
        {
            return NotFound();
        }

        LiveStream? copy = _store.BrowserCopy(id);
        if (copy?.PlaySessionId != body.PlaySessionId || copy.DeviceId != DeviceId)
        {
            copy = FromTranscode(body.PlaySessionId, body.Durations);
            if (copy == null || copy.ItemId != stream.ItemId)
            {
                return Conflict();
            }

            copy = copy with { CopyOf = stream.PlaySessionId, Subtitle = TextSubtitle(_transcodes.GetTranscodingJob(body.PlaySessionId)!, body.Subtitle) };
        }

        switch (_store.SetBrowserCopy(id, copy with { At = _store.Now() }))
        {
            case null:
                return Conflict();
            case true:
                await Notify(team!).ConfigureAwait(false);
                break;
        }

        return NoContent();
    }

    [HttpDelete("Teams/{id}/Copy")]
    public Task<ActionResult> StopCopy(Guid id) => Change(id, () => _store.Get(id, Me) != null && _store.StopBrowserCopy(id, DeviceId));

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
        if (stream?.DirectSeconds != null)
        {
            stream = _store.BrowserCopy(id);
        }

        return stream is { DirectSeconds: null } && stream.PlaySessionId == session && _library.GetItemById<BaseItem>(stream.ItemId, Me) != null ? stream : null;
    }

    /// <summary>
    /// The caller's own running transcode. The item comes from the server's job, never from the caller, so
    /// the access check members go through always matches what they are actually sent.
    /// </summary>
    private LiveStream? FromTranscode(string session, double[]? durations)
    {
        TranscodingJob? job = _transcodes.GetTranscodingJob(session);
        return job?.Path == null || job.DeviceId != DeviceId || !Guid.TryParse(job.MediaSource?.Id, out Guid itemId)
            || _library.GetItemById<BaseItem>(itemId, Me) == null
            || durations is not { Length: > 0 and <= MaxSegments }
            || durations.Any(d => !double.IsFinite(d) || d < 0 || d > 600)
            ? null
            : new LiveStream(session, DeviceId, itemId, Path.ChangeExtension(job.Path, null), durations);
    }

    /// <summary>Null for picture subtitles: those are already burned into the video.</summary>
    private static int? TextSubtitle(TranscodingJob job, int? index) =>
        job.MediaSource?.MediaStreams.FirstOrDefault(s => s.Index == index && s.IsTextSubtitleStream)?.Index;

    /// <summary>PR1ME viewers each download the original file, so the admin can cap its size.</summary>
    private static bool FitsApp(BaseItem item) => Config.AppMaxMbps <= 0 || (item.TotalBitrate ?? 0) <= Config.AppMaxMbps * 1_000_000;

    private object Describe(Team team, JUser me)
    {
        bool owner = team.OwnerId == me.Id;
        LiveStream? stream = _store.Stream(team.Id);
        BaseItem? item = stream == null ? null : _library.GetItemById<BaseItem>(stream.ItemId, me.Id);
        LiveStream? copy = item == null ? null : _store.BrowserCopy(team.Id);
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
            voice = Config.VoiceEnabled ? _store.Voice(team.Id).Select(v => new { id = v.Id, user = Person(v.User), muted = v.Muted }).Where(v => v.user != null) : null,
            chat = _store.Chat(team.Id).Select(c => new { id = c.Id, user = Person(c.UserId), text = c.Text, system = c.System, at = Ms(c.At) }),
            // Titles the caller's account may not open are never named.
            stream = stream == null ? null : new
            {
                id = stream.PlaySessionId,
                allowed = item != null,
                itemId = item?.Id.ToString("N"),
                title = item is Episode ep ? ep.SeriesName : item?.Name,
                subtitle = item is Episode e ? $"S{e.ParentIndexNumber} E{e.IndexNumber} · {e.Name}" : item?.ProductionYear?.ToString(CultureInfo.InvariantCulture),
                direct = stream.DirectSeconds != null,
                app = item != null && FitsApp(item),
                duration = stream.Length,
                position = stream.Position,
                playing = stream.Playing,
                rate = stream.Rate,
                at = Ms(stream.At),
                copy = copy?.PlaySessionId, // what browsers play when the owner is in PR1ME
                textTrack = item == null ? null : (copy ?? stream).Subtitle
            }
        };
    }

    /// <summary>Null for users who were deleted or hidden by the admin.</summary>
    private object? Person(Guid id)
    {
        if (!_people.TryGetValue(id, out object? person))
        {
            JUser? user = id == Guid.Empty || Config.Hides(id) ? null : _users.GetUserById(id);
            _people[id] = person = user == null ? null : new { id = user.Id.ToString("N"), name = user.Username, image = user.ProfileImage != null };
        }

        return person;
    }

    private async Task<ActionResult> ChangeVoice(VoicePeer? peer)
    {
        if (peer == null || _store.Get(peer.Team, Me) is not Team team)
        {
            return NotFound();
        }

        await Notify(team).ConfigureAwait(false);
        return NoContent();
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
        return Task.WhenAll(_store.DevicesOf(people).Where(d => d != exceptDevice).Select(device => Push(device, new { })));
    }

    private async Task Push(string device, object arguments)
    {
        try
        {
            await _sessions.SendMessageToUserDeviceSessions(device, SessionMessageType.GeneralCommand, new { Name = "WatchTeam", Arguments = arguments }, CancellationToken.None).ConfigureAwait(false);
        }
        catch (Exception ex) when (ex is not OutOfMemoryException)
        {
            // A closed tab. It catches up by polling when it returns.
        }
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
