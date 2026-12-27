using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Session;
using MediaBrowser.Model.Session;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.WatchTeam;

/// <summary>
/// Shares what a team owner plays in a player that cannot tell us itself: the phone apps' native player, a
/// TV app, or an account that may not transcode. Jellyfin already hears from every player where it is.
/// Members then watch the original file, as they do when the owner plays in PR1ME.
/// </summary>
public sealed class OwnerWatcher : IHostedService
{
    /// <summary>The web player reports by itself within seconds, and its transcode is shared, so it goes first.</summary>
    private static readonly TimeSpan HeadStart = TimeSpan.FromSeconds(8);
    private readonly TeamStore _store;
    private readonly ISessionManager _sessions;
    private readonly ILibraryManager _library;
    private readonly ILogger<OwnerWatcher> _log;
    private readonly Dictionary<string, (Guid Item, DateTime Since)> _playing = new();

    public OwnerWatcher(TeamStore store, ISessionManager sessions, ILibraryManager library, ILogger<OwnerWatcher> log)
    {
        _store = store;
        _sessions = sessions;
        _library = library;
        _log = log;
    }

    public Task StartAsync(CancellationToken cancellationToken)
    {
        _sessions.PlaybackStart += OnProgress;
        _sessions.PlaybackProgress += OnProgress;
        _sessions.PlaybackStopped += OnStopped;
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        _sessions.PlaybackStart -= OnProgress;
        _sessions.PlaybackProgress -= OnProgress;
        _sessions.PlaybackStopped -= OnStopped;
        return Task.CompletedTask;
    }

    /// <summary>Tells everyone in the team that something changed.</summary>
    public static Task Notify(TeamStore store, ISessionManager sessions, Team team, string? exceptDevice = null)
    {
        var people = team.Members.Concat(team.Invited).Append(team.OwnerId).ToHashSet();
        return Task.WhenAll(store.DevicesOf(people).Where(d => d != exceptDevice).Select(device => Push(sessions, device, new { })));
    }

    public static async Task Push(ISessionManager sessions, string device, object arguments)
    {
        try
        {
            await sessions.SendMessageToUserDeviceSessions(device, SessionMessageType.GeneralCommand, new { Name = "WatchTeam", Arguments = arguments }, CancellationToken.None).ConfigureAwait(false);
        }
        catch (Exception ex) when (ex is not OutOfMemoryException)
        {
            // A closed tab. It catches up by polling when it returns.
        }
    }

    // Automatic reports are the server's guess, which goes on for minutes after an app was closed.
    private void OnProgress(object? sender, PlaybackProgressEventArgs e) => Safely(async () =>
    {
        // PR1ME shares by itself, and there members report what they play too.
        if (e.IsAutomated || e.Session is not { } session || string.IsNullOrEmpty(e.DeviceId) || session.Client == WatchTeamController.AppClient
            || Plugin.Instance!.Configuration.Hides(session.UserId))
        {
            return;
        }

        Team? team = _store.For(session.UserId).Find(t => t.OwnerId == session.UserId);
        BaseItem? item = Guid.TryParse(e.MediaSourceId, out Guid version) ? _library.GetItemById<BaseItem>(version, session.UserId) : null;
        item ??= e.Item;
        if (team is not { Sharing: true, Members.Count: > 0 } || item is not Video || item.RunTimeTicks is not > 0)
        {
            return;
        }

        DateTime now = _store.Now();
        lock (_playing)
        {
            if (!_playing.TryGetValue(e.DeviceId, out var old) || old.Item != item.Id)
            {
                _playing[e.DeviceId] = (item.Id, now);
                return;
            }

            if (now - old.Since < HeadStart)
            {
                return;
            }
        }

        LiveStream next = new(string.Empty, e.DeviceId, item.Id, string.Empty, Array.Empty<double>())
        {
            DirectSeconds = TimeSpan.FromTicks(item.RunTimeTicks.Value).TotalSeconds,
            Position = TimeSpan.FromTicks(Math.Max(0, e.PlaybackPositionTicks ?? 0)).TotalSeconds,
            Playing = !e.IsPaused,
            At = now
        };
        if (_store.SetWatched(team.Id, next))
        {
            await Notify(_store, _sessions, team).ConfigureAwait(false);
        }
    });

    private void OnStopped(object? sender, PlaybackStopEventArgs e) => Safely(async () =>
    {
        if (string.IsNullOrEmpty(e.DeviceId) || e.Session is not { } session)
        {
            return;
        }

        lock (_playing)
        {
            _playing.Remove(e.DeviceId);
        }

        Team? team = _store.For(session.UserId).Find(t => t.OwnerId == session.UserId);
        if (team != null && _store.StopWatched(team.Id, e.DeviceId))
        {
            await Notify(_store, _sessions, team).ConfigureAwait(false);
        }
    });

    /// <summary>A problem here must never disturb Jellyfin's own playback.</summary>
    private async void Safely(Func<Task> work)
    {
        try
        {
            await work().ConfigureAwait(false);
        }
        catch (Exception ex) when (ex is not OutOfMemoryException)
        {
            _log.LogWarning(ex, "Watch Team could not follow the owner's player");
        }
    }
}
