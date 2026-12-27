using Jellyfin.Plugin.WatchTeam;
using Xunit;

public class TeamStoreTests : IDisposable
{
    private readonly Guid _owner = Guid.NewGuid(), _friend = Guid.NewGuid(), _stranger = Guid.NewGuid();
    private readonly string _file = Path.Combine(Path.GetTempPath(), Guid.NewGuid() + ".json");
    private readonly TeamStore _store;
    private readonly Guid _id;
    private DateTime _now = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    public TeamStoreTests()
    {
        _store = new TeamStore(_file) { Now = () => _now };
        _store.Create(_owner, "Movie night");
        _id = _store.For(_owner).Single().Id;
    }

    public void Dispose() => File.Delete(_file);

    private LiveStream Playing(double position, string session = "a") => new(session, "tv", Guid.NewGuid(), "x", new[] { 3.0 }) { Position = position, Playing = true, At = _now };

    [Fact]
    public void Strangers_see_nothing_and_cannot_let_themselves_in()
    {
        Assert.Empty(_store.For(_stranger));
        Assert.Null(_store.Get(_id, _stranger));
        Assert.False(_store.Accept(_id, _stranger));
        Assert.False(_store.Invite(_id, _stranger, _stranger));
        Assert.False(_store.Remove(_id, _stranger, _owner));
        Assert.False(_store.Delete(_id, _stranger));
    }

    [Fact]
    public void Invited_person_is_not_a_member_until_they_accept()
    {
        Assert.True(_store.Invite(_id, _owner, _friend));
        Assert.Single(_store.For(_friend));
        Assert.Null(_store.Get(_id, _friend));
        Assert.True(_store.Accept(_id, _friend));
        Assert.NotNull(_store.Get(_id, _friend));
    }

    [Fact]
    public void Only_the_owner_invites_removes_and_deletes()
    {
        _store.Invite(_id, _owner, _friend);
        _store.Accept(_id, _friend);
        Assert.False(_store.Invite(_id, _friend, _stranger));
        Assert.False(_store.Delete(_id, _friend));
        Assert.True(_store.Remove(_id, _owner, _friend));
        Assert.Null(_store.Get(_id, _friend));
    }

    [Fact]
    public void Teams_survive_a_restart_and_each_owner_has_one()
    {
        _store.Create(_owner, "Second");
        Assert.Equal("Movie night", new TeamStore(_file).For(_owner).Single().Name);
    }

    [Fact]
    public void Members_are_only_told_when_playback_really_changes()
    {
        Assert.True(_store.SetStream(_id, Playing(10)));
        _now = _now.AddSeconds(5);
        Assert.False(_store.SetStream(_id, Playing(15.2)));
        Assert.True(_store.SetStream(_id, Playing(300)));
        Assert.True(_store.SetStream(_id, Playing(300) with { Playing = false }));
        Assert.True(_store.SetStream(_id, Playing(300, "b") with { Playing = false }));
    }

    [Fact]
    public void Silent_owner_ends_the_stream_and_chat_clears_later()
    {
        _store.SetStream(_id, Playing(10));
        _store.Say(_id, _owner, "hi");
        _now = _now.AddSeconds(91);
        Assert.Null(_store.Stream(_id));
        Assert.Single(_store.Chat(_id));
        _now = _now.AddMinutes(11);
        Assert.Empty(_store.Chat(_id));
    }

    [Fact]
    public void Viewers_drop_off_when_they_go_quiet()
    {
        Assert.Equal((null, _id), _store.Seen("phone", _friend, _id));
        Assert.Equal((null, null), _store.Seen("phone", _friend, _id));
        Assert.Equal(_friend, _store.Viewers(_id).Single());
        _now = _now.AddSeconds(51);
        Assert.Empty(_store.Viewers(_id));
    }

    [Fact]
    public void A_second_tab_does_not_hide_a_viewer_but_leaving_does()
    {
        _store.Seen("phone", _friend, _id);
        Assert.Equal((null, null), _store.Seen("phone", _friend, null));
        Assert.Single(_store.Viewers(_id));
        Assert.Equal((_id, null), _store.Seen("phone", _friend, Guid.Empty));
        Assert.Empty(_store.Viewers(_id));
    }

    [Fact]
    public void Voice_is_for_members_only_and_ends_with_membership()
    {
        Assert.Null(_store.JoinVoice(_id, _friend, "phone"));
        _store.Invite(_id, _owner, _friend);
        Assert.Null(_store.JoinVoice(_id, _friend, "phone"));
        _store.Accept(_id, _friend);
        VoicePeer peer = _store.JoinVoice(_id, _friend, "phone")!;
        Assert.Null(_store.MyVoice(peer.Id, _stranger, "phone"));
        Assert.True(_store.MyVoice(peer.Id, _friend, "phone", true)!.Muted);
        _store.Remove(_id, _owner, _friend);
        Assert.Empty(_store.Voice(_id));
        Assert.Null(_store.MyVoice(peer.Id, _friend, "phone"));
    }

    [Fact]
    public void Voice_has_a_limit_and_quiet_browsers_drop_out()
    {
        for (int i = 0; i < TeamStore.MaxVoice; i++)
        {
            Assert.NotNull(_store.JoinVoice(_id, _owner, "tab" + i));
        }

        Assert.Null(_store.JoinVoice(_id, _owner, "one more"));
        Assert.NotNull(_store.JoinVoice(_id, _owner, "tab0"));
        _now = _now.AddSeconds(91);
        Assert.Empty(_store.Voice(_id));
    }

    [Fact]
    public void Admin_can_delete_any_team()
    {
        Assert.True(_store.Delete(_id, null));
        Assert.Empty(_store.All());
    }

    [Fact]
    public void An_original_file_has_its_own_length_and_moves_like_any_stream()
    {
        LiveStream file = new("s", "phone", Guid.NewGuid(), string.Empty, Array.Empty<double>()) { DirectSeconds = 5400, Position = 10, Playing = true, At = _now };
        Assert.Equal(5400, file.Length);
        Assert.True(_store.SetStream(_id, file));
        _now = _now.AddSeconds(10);
        Assert.False(_store.SetStream(_id, file with { Position = 20.2, At = _now })); // where members already think it is
        Assert.True(_store.SetStream(_id, file with { Position = 90, At = _now }));
        Assert.Equal(6, new LiveStream("t", "tab", Guid.NewGuid(), "x", new double[] { 3, 3 }).Length);
    }

    [Fact]
    public void Browsers_share_one_copy_of_what_an_owner_plays_in_pr1me()
    {
        LiveStream file = new("film", "phone", Guid.NewGuid(), string.Empty, Array.Empty<double>()) { DirectSeconds = 5400, At = _now };
        LiveStream copy = new("c1", "tab1", file.ItemId, "x", new double[] { 3 }) { CopyOf = "film", At = _now };
        _store.SetStream(_id, file);
        Assert.True(_store.SetBrowserCopy(_id, copy)); // new: tell the others
        Assert.False(_store.SetBrowserCopy(_id, copy));
        Assert.Null(_store.SetBrowserCopy(_id, copy with { PlaySessionId = "c2", DeviceId = "tab2" })); // one is enough
        Assert.False(_store.StopBrowserCopy(_id, "tab2"));
        Assert.Equal("c1", _store.BrowserCopy(_id)!.PlaySessionId);
        _now = _now.AddSeconds(40); // its browser went away without a word
        Assert.Null(_store.BrowserCopy(_id));
        Assert.True(_store.SetBrowserCopy(_id, copy with { DeviceId = "tab2", At = _now }));
        _store.SetStream(_id, file with { PlaySessionId = "next film", At = _now });
        Assert.Null(_store.BrowserCopy(_id));
    }

    [Fact]
    public void What_the_server_sees_is_shared_only_when_nothing_better_reports()
    {
        LiveStream seen = Playing(10) with { DeviceId = "phone", DirectSeconds = 100 };
        Assert.True(_store.SetWatched(_id, seen));
        string first = _store.Stream(_id)!.PlaySessionId;
        _now = _now.AddSeconds(10);
        Assert.False(_store.SetWatched(_id, seen with { Position = 20, At = _now })); // just playing on
        Assert.Equal(first, _store.Stream(_id)!.PlaySessionId);
        Assert.False(_store.SetWatched(_id, seen with { DeviceId = "other", At = _now }));
        Assert.True(_store.SetWatched(_id, seen with { ItemId = Guid.NewGuid(), At = _now })); // next film, new popup
        Assert.NotEqual(first, _store.Stream(_id)!.PlaySessionId);
        Assert.False(_store.StopWatched(_id, "other"));

        _store.SetStream(_id, Playing(20) with { DeviceId = "phone" }); // the page reports after all
        Assert.False(_store.SetWatched(_id, seen with { At = _now }));
        Assert.False(_store.StopWatched(_id, "phone"));
        Assert.Equal("a", _store.Stream(_id)!.PlaySessionId);
    }
}
