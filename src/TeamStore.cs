using System.Text.Json;

namespace Jellyfin.Plugin.WatchTeam;

public class Team
{
    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public Guid OwnerId { get; set; }

    public List<Guid> Members { get; set; } = new();

    public List<Guid> Invited { get; set; } = new();

    /// <summary>When off, the owner watches alone: normal playback, nobody is told.</summary>
    public bool Sharing { get; set; } = true;

    public bool Has(Guid user) => OwnerId == user || Members.Contains(user);
}

public record ChatLine(long Id, Guid UserId, string Text, bool System, DateTime At);

/// <summary>What the owner is playing now. Replaced as a whole when a new transcode starts.</summary>
public record LiveStream(string PlaySessionId, string DeviceId, Guid ItemId, string BasePath, double[] Durations)
{
    public double Position { get; init; }

    public bool Playing { get; init; }

    public double Rate { get; init; } = 1;

    public int? Subtitle { get; init; }

    /// <summary>The sound track the owner's page plays, for members who get their own picture.</summary>
    public int? Audio { get; init; }

    public DateTime At { get; init; }

    /// <summary>For a browser copy: the owner's PlaySessionId it was made for.</summary>
    public string? CopyOf { get; init; }

    /// <summary>Length in seconds when the owner plays the original file in PR1ME. There is no transcode to share then.</summary>
    public double? DirectSeconds { get; init; }

    /// <summary>Seen by the server in the owner's session, not reported by the owner's page or by PR1ME.</summary>
    public bool Watched { get; init; }

    public double Length => DirectSeconds ?? Durations.Sum();

    public double PositionAt(DateTime now) => Playing ? Position + ((now - At).TotalSeconds * Rate) : Position;
}

/// <summary>One browser in a team's voice chat. The id is random, so members never learn device ids.</summary>
public record VoicePeer(string Id, Guid Team, Guid User, string DeviceId, bool Muted, DateTime At);

/// <summary>Teams (saved to disk) plus their live stream, chat and viewers (memory only).</summary>
public class TeamStore
{
    public const int MaxChat = 100;

    /// <summary>Everyone sends their sound to everyone else, so upload grows with each person.</summary>
    public const int MaxVoice = 8;
    private static readonly TimeSpan StreamTimeout = TimeSpan.FromSeconds(90);
    private static readonly TimeSpan CopyTimeout = TimeSpan.FromSeconds(35);
    private static readonly TimeSpan ViewerTimeout = TimeSpan.FromSeconds(50);
    private static readonly TimeSpan VoiceTimeout = TimeSpan.FromSeconds(90);
    private static readonly TimeSpan ChatKeptAfterStop = TimeSpan.FromMinutes(10);

    private readonly object _lock = new();
    private readonly string _file;
    private readonly List<Team> _teams;
    private readonly Dictionary<Guid, Room> _rooms = new();
    private readonly Dictionary<string, Device> _devices = new();
    private readonly List<VoicePeer> _voice = new();
    private long _chatId;

    public TeamStore(string file)
    {
        _file = file;
        _teams = File.Exists(file) ? JsonSerializer.Deserialize<List<Team>>(File.ReadAllText(file)) ?? new() : new();
    }

    public Func<DateTime> Now { get; set; } = () => DateTime.UtcNow;

    public List<Team> All()
    {
        lock (_lock)
        {
            return _teams.Select(Copy).ToList();
        }
    }

    /// <summary>Copies of the teams this user owns, belongs to or is invited to.</summary>
    public List<Team> For(Guid user)
    {
        lock (_lock)
        {
            return _teams.Where(t => t.Has(user) || t.Invited.Contains(user)).Select(Copy).ToList();
        }
    }

    /// <summary>The team, only if this user is in it. Everyone else gets null, as if it did not exist.</summary>
    public Team? Get(Guid id, Guid user)
    {
        lock (_lock)
        {
            Team? team = _teams.Find(t => t.Id == id && t.Has(user));
            return team == null ? null : Copy(team);
        }
    }

    public void Create(Guid owner, string name)
    {
        lock (_lock)
        {
            if (!_teams.Exists(t => t.OwnerId == owner))
            {
                _teams.Add(new Team { Id = Guid.NewGuid(), Name = name, OwnerId = owner });
                Save();
            }
        }
    }

    /// <summary>Deletes a team. Without an owner to check, it is the admin deleting it.</summary>
    public bool Delete(Guid id, Guid? owner)
    {
        lock (_lock)
        {
            if (_teams.RemoveAll(t => t.Id == id && (owner == null || t.OwnerId == owner)) == 0)
            {
                return false;
            }

            _rooms.Remove(id);
            Save();
            return true;
        }
    }

    public bool Invite(Guid id, Guid owner, Guid user) => Change(id, t => t.OwnerId == owner && !t.Has(user) && !t.Invited.Contains(user), t => t.Invited.Add(user));

    public bool Accept(Guid id, Guid user) => Change(id, t => t.Invited.Contains(user), t =>
    {
        t.Invited.Remove(user);
        t.Members.Add(user);
    });

    /// <summary>The owner removes someone, or someone leaves or declines for themselves.</summary>
    public bool Remove(Guid id, Guid caller, Guid user) => Change(
        id,
        t => (t.OwnerId == caller || caller == user) && (t.Members.Contains(user) || t.Invited.Contains(user)),
        t =>
        {
            t.Members.Remove(user);
            t.Invited.Remove(user);
        });

    public bool SetSharing(Guid id, Guid owner, bool on) => Change(id, t => t.OwnerId == owner, t =>
    {
        t.Sharing = on;
        if (!on)
        {
            Stop(id);
        }
    });

    public LiveStream? Stream(Guid id)
    {
        lock (_lock)
        {
            Room room = RoomOf(id);
            if (room.Stream != null && Now() - room.Stream.At > StreamTimeout)
            {
                Stop(id);
            }

            return room.Stream;
        }
    }

    /// <summary>Stores the owner's latest position. True when members have to be told right away.</summary>
    public bool SetStream(Guid id, LiveStream next)
    {
        lock (_lock)
        {
            LiveStream? old = Stream(id);
            Room room = RoomOf(id);
            room.Stream = next;
            room.StoppedAt = null;
            return old == null
                || old.PlaySessionId != next.PlaySessionId
                || old.Playing != next.Playing
                || old.Subtitle != next.Subtitle
                || Math.Abs(old.Rate - next.Rate) > 0.01
                || Math.Abs(old.PositionAt(next.At) - next.Position) > 1;
        }
    }

    /// <summary>
    /// The same for what the server saw the owner play. Only when nothing better reports: the owner's own
    /// page or PR1ME, or another device that is already shared.
    /// </summary>
    public bool SetWatched(Guid id, LiveStream next)
    {
        lock (_lock)
        {
            LiveStream? old = Stream(id);
            bool same = old is { Watched: true } && old.DeviceId == next.DeviceId;
            if (old != null && !same && Now() - old.At < TimeSpan.FromSeconds(20))
            {
                return false;
            }

            return SetStream(id, next with { Watched = true, PlaySessionId = same && old!.ItemId == next.ItemId ? old.PlaySessionId : Guid.NewGuid().ToString("N") });
        }
    }

    public bool StopWatched(Guid id, string deviceId)
    {
        lock (_lock)
        {
            if (Stream(id) is not { Watched: true } stream || stream.DeviceId != deviceId)
            {
                return false;
            }

            Stop(id);
            return true;
        }
    }

    /// <summary>
    /// The transcode one browser member makes of the original file an owner plays in PR1ME. Every other
    /// browser in the team is served from it.
    /// </summary>
    public LiveStream? BrowserCopy(Guid id)
    {
        lock (_lock)
        {
            LiveStream? stream = Stream(id);
            Room room = RoomOf(id);
            if (room.Copy != null && (stream?.DirectSeconds == null || room.Copy.CopyOf != stream.PlaySessionId || Now() - room.Copy.At > CopyTimeout))
            {
                room.Copy = null;
            }

            return room.Copy;
        }
    }

    /// <summary>Offers a browser copy or keeps it alive. Null when another device already makes one.</summary>
    public bool? SetBrowserCopy(Guid id, LiveStream copy)
    {
        lock (_lock)
        {
            LiveStream? old = BrowserCopy(id);
            if (old != null && old.DeviceId != copy.DeviceId)
            {
                return null;
            }

            RoomOf(id).Copy = copy;
            return old?.PlaySessionId != copy.PlaySessionId;
        }
    }

    public bool StopBrowserCopy(Guid id, string deviceId)
    {
        lock (_lock)
        {
            Room room = RoomOf(id);
            bool mine = room.Copy?.DeviceId == deviceId;
            room.Copy = mine ? null : room.Copy;
            return mine;
        }
    }

    public void Stop(Guid id)
    {
        lock (_lock)
        {
            Room room = RoomOf(id);
            if (room.Stream != null)
            {
                room.Stream = null;
                room.Copy = null;
                room.StoppedAt = Now();
            }
        }
    }

    public void Say(Guid id, Guid user, string text, bool system = false)
    {
        lock (_lock)
        {
            List<ChatLine> chat = RoomOf(id).Chat;
            chat.Add(new ChatLine(++_chatId, user, text, system, Now()));
            if (chat.Count > MaxChat)
            {
                chat.RemoveAt(0);
            }
        }
    }

    public List<ChatLine> Chat(Guid id)
    {
        lock (_lock)
        {
            Stream(id);
            Room room = RoomOf(id);
            if (room.StoppedAt is DateTime stopped && Now() - stopped > ChatKeptAfterStop)
            {
                room.Chat.Clear();
                room.StoppedAt = null;
            }

            return room.Chat.ToList();
        }
    }

    /// <summary>
    /// Remembers which web client belongs to whom. Returns the team it stopped and started watching, if any.
    /// Null keeps a recent "watching", as it may come from a second tab. An empty id means they left.
    /// </summary>
    public (Guid? Left, Guid? Joined) Seen(string deviceId, Guid user, Guid? watching)
    {
        lock (_lock)
        {
            DateTime now = Now();
            Device? old = _devices.GetValueOrDefault(deviceId);
            Guid? before = old != null && now - old.WatchedAt < ViewerTimeout ? old.Watching : null;
            bool keep = watching == null && before != null && old!.User == user;
            Guid? after = keep ? before : watching == Guid.Empty ? null : watching;
            bool changed = before != after || (after != null && old!.User != user);
            _devices[deviceId] = new Device(user, after, keep ? old!.WatchedAt : now, now);
            foreach (string gone in _devices.Where(d => now - d.Value.At > TimeSpan.FromHours(12)).Select(d => d.Key).ToList())
            {
                _devices.Remove(gone);
            }

            return changed ? (before, after) : (null, null);
        }
    }

    /// <summary>Adds a browser to the voice chat. Null when they are not in the team or it is full.</summary>
    public VoicePeer? JoinVoice(Guid id, Guid user, string deviceId)
    {
        lock (_lock)
        {
            _voice.RemoveAll(v => v.DeviceId == deviceId || Now() - v.At > VoiceTimeout);
            if (!_teams.Exists(t => t.Id == id && t.Has(user)) || Voice(id).Count >= MaxVoice)
            {
                return null;
            }

            VoicePeer peer = new(Guid.NewGuid().ToString("N"), id, user, deviceId, false, Now());
            _voice.Add(peer);
            return peer;
        }
    }

    /// <summary>Who is in the voice chat now. Someone removed from the team drops out at once.</summary>
    public List<VoicePeer> Voice(Guid id)
    {
        lock (_lock)
        {
            Team? team = _teams.Find(t => t.Id == id);
            return team == null ? new() : _voice.Where(v => v.Team == id && team.Has(v.User) && Now() - v.At < VoiceTimeout).ToList();
        }
    }

    /// <summary>The caller's own voice entry, kept alive. Null when it is not theirs or has ended.</summary>
    public VoicePeer? MyVoice(string peer, Guid user, string deviceId, bool? muted = null)
    {
        lock (_lock)
        {
            int i = _voice.FindIndex(v => v.Id == peer && v.User == user && v.DeviceId == deviceId);
            if (i < 0 || !Voice(_voice[i].Team).Contains(_voice[i]))
            {
                return null;
            }

            return _voice[i] = _voice[i] with { Muted = muted ?? _voice[i].Muted, At = Now() };
        }
    }

    public void LeaveVoice(VoicePeer peer)
    {
        lock (_lock)
        {
            _voice.RemoveAll(v => v.Id == peer.Id);
        }
    }

    public List<Guid> Viewers(Guid id)
    {
        lock (_lock)
        {
            return _devices.Values.Where(d => d.Watching == id && Now() - d.WatchedAt < ViewerTimeout).Select(d => d.User).Distinct().ToList();
        }
    }

    public List<string> DevicesOf(IEnumerable<Guid> users)
    {
        lock (_lock)
        {
            return _devices.Where(d => users.Contains(d.Value.User)).Select(d => d.Key).ToList();
        }
    }

    private static Team Copy(Team t) => new()
    {
        Id = t.Id, Name = t.Name, OwnerId = t.OwnerId, Members = t.Members.ToList(), Invited = t.Invited.ToList(), Sharing = t.Sharing
    };

    private bool Change(Guid id, Func<Team, bool> allowed, Action<Team> change)
    {
        lock (_lock)
        {
            Team? team = _teams.Find(t => t.Id == id);
            if (team == null || !allowed(team))
            {
                return false;
            }

            change(team);
            Save();
            return true;
        }
    }

    private Room RoomOf(Guid id)
    {
        if (!_rooms.TryGetValue(id, out Room? room))
        {
            _rooms[id] = room = new Room();
        }

        return room;
    }

    private void Save()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(_file)!);
        File.WriteAllText(_file + ".tmp", JsonSerializer.Serialize(_teams));
        File.Move(_file + ".tmp", _file, true);
    }

    private sealed class Room
    {
        public List<ChatLine> Chat { get; } = new();

        public LiveStream? Stream { get; set; }

        public LiveStream? Copy { get; set; }

        public DateTime? StoppedAt { get; set; }
    }

    private sealed record Device(Guid User, Guid? Watching, DateTime WatchedAt, DateTime At);
}
