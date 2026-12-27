using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.WatchTeam;

/// <summary>
/// Watch Team. Private teams that watch the owner's stream together, with chat. The web part is
/// injected into jellyfin-web through the File Transformation plugin.
/// </summary>
public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    private static readonly Guid PluginGuid = Guid.Parse("3f1c9a90-6afb-4144-b1dd-d001c0c27f12");
    private static readonly Guid TransformGuid = Guid.Parse("bc55170e-08bb-47c8-ab59-4a903b6e5f91");
    private static int _registering;

    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;

        // File Transformation may load after this plugin, so retry until it shows up.
        if (Interlocked.Exchange(ref _registering, 1) == 0)
        {
            _ = Task.Run(RegisterAsync);
        }
    }

    public static Plugin? Instance { get; private set; }

    public override string Name => "Watch Team";

    public override Guid Id => PluginGuid;

    public override string Description => "Private watch-together teams with chat. Members share the owner's single transcode.";

    public IEnumerable<PluginPageInfo> GetPages()
    {
        yield return new PluginPageInfo
        {
            Name = "WatchTeam",
            EmbeddedResourcePath = GetType().Namespace + ".web.configPage.html"
        };
    }

    private static async Task RegisterAsync()
    {
        for (int attempt = 0; attempt < 120; attempt++)
        {
            if (TryRegisterTransformation())
            {
                return;
            }

            await Task.Delay(2000).ConfigureAwait(false);
        }

        Console.Error.WriteLine("[Watch Team] File Transformation plugin not found. Is it installed?");
    }

    private static bool TryRegisterTransformation()
    {
        try
        {
            Assembly? assembly = AssemblyLoadContext.All
                .SelectMany(x => x.Assemblies)
                .FirstOrDefault(x => x.FullName?.Contains(".FileTransformation", StringComparison.Ordinal) ?? false);
            MethodInfo? method = assembly?.GetTypes().FirstOrDefault(t => t.Name == "PluginInterface")?.GetMethod("RegisterTransformation");
            if (method == null)
            {
                return false;
            }

            string json = JsonSerializer.Serialize(new
            {
                id = TransformGuid,
                fileNamePattern = "index.html",
                callbackAssembly = typeof(Plugin).Assembly.FullName,
                callbackClass = typeof(Transformer).FullName,
                callbackMethod = nameof(Transformer.Inject)
            });

            method.Invoke(null, new[] { BuildPayload(json, method.GetParameters()[0].ParameterType) });
            Console.WriteLine("[Watch Team] RegisterTransformation succeeded.");
            return true;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("[Watch Team] RegisterTransformation attempt failed: " + (ex.InnerException?.Message ?? ex.Message));
            return false;
        }
    }

    private static object BuildPayload(string json, Type parameterType)
    {
        if (parameterType == typeof(string))
        {
            return json;
        }

        // Newtonsoft JObject, which File Transformation takes.
        MethodInfo? parse = parameterType.GetMethod("Parse", new[] { typeof(string) });
        return parse != null
            ? parse.Invoke(null, new object[] { json })!
            : JsonSerializer.Deserialize(json, parameterType)!;
    }
}

public class PluginServiceRegistrator : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddSingleton(_ => new TeamStore(Path.Combine(Plugin.Instance!.DataFolderPath, "teams.json")));
        serviceCollection.AddHostedService<OwnerWatcher>();
    }
}
