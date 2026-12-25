using System.Text.Json.Serialization;

namespace Jellyfin.Plugin.WatchTeam;

public class PatchRequestPayload
{
    [JsonPropertyName("contents")]
    public string? Contents { get; set; }
}

public static class Transformer
{
    private const string Marker = "id=\"watch-team\"";

    /// <summary>
    /// Called by File Transformation for files matching "index.html". Anything that is not a real
    /// HTML page (or already has the script) is returned exactly as received.
    /// </summary>
    public static string Inject(PatchRequestPayload payload)
    {
        string? original = payload.Contents;
        if (string.IsNullOrEmpty(original) || original.Contains(Marker, StringComparison.Ordinal))
        {
            return original!;
        }

        // The build id changes with every build, so browsers can cache the script and still get updates.
        string tag = "<script defer " + Marker + " src=\"../WatchTeam/client.js?v=" + typeof(Transformer).Module.ModuleVersionId.ToString("N") + "\"></script>";
        int index = original.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
        return index < 0 ? original : original.Insert(index, tag);
    }
}
