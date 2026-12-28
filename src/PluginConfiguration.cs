using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.WatchTeam;

public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>Comma-separated ids of users who do not get Watch Team at all.</summary>
    public string HiddenUserIds { get; set; } = string.Empty;

    /// <summary>Highest quality of the shared stream. 0 is no limit.</summary>
    public double MaxMbps { get; set; } = 10;

    /// <summary>Watch Team in the PR1ME app, where everyone plays the original file.</summary>
    public bool AppEnabled { get; set; } = true;

    /// <summary>Largest file a team may watch in PR1ME, as every viewer downloads all of it. 0 is no limit.</summary>
    public double AppMaxMbps { get; set; }

    public bool VoiceEnabled { get; set; } = true;

    /// <summary>Lets browsers behind home routers find each other. It sees their IP addresses, never the sound.</summary>
    public string StunServer { get; set; } = "stun:stun.cloudflare.com:3478";

    /// <summary>Optional relay for networks where a direct connection is impossible.</summary>
    public string TurnServer { get; set; } = string.Empty;

    public string TurnUser { get; set; } = string.Empty;

    public string TurnPassword { get; set; } = string.Empty;

    public bool Hides(Guid user) => HiddenUserIds
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Any(part => Guid.TryParse(part, out Guid id) && id == user);
}
