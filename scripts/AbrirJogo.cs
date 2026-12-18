using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

internal static class AbrirJogo
{
    private const string GameUrl = "http://127.0.0.1:5173";
    private const string HealthUrl = "http://127.0.0.1:2567/health";
    private const int StartupTimeoutSeconds = 45;

    private static string projectRoot;
    private static string logsDirectory;

    [STAThread]
    private static int Main()
    {
        projectRoot = Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory);
        logsDirectory = Path.Combine(projectRoot, "logs");

        try
        {
            ValidateProject();
            Directory.CreateDirectory(logsDirectory);

            if (!IsReady(HealthUrl))
            {
                StartProcess(
                    Path.Combine(projectRoot, "server"),
                    "npm start",
                    Path.Combine(logsDirectory, "servidor.log"));
            }

            if (!IsReady(GameUrl))
            {
                StartProcess(
                    Path.Combine(projectRoot, "client"),
                    "npm run dev -- --host 127.0.0.1 --port 5173 --strictPort",
                    Path.Combine(logsDirectory, "cliente.log"));
            }

            if (!WaitUntilReady(HealthUrl))
            {
                throw new InvalidOperationException(
                    "O servidor não iniciou. Verifique se o Node.js está instalado e consulte logs\\servidor.log.");
            }

            if (!WaitUntilReady(GameUrl))
            {
                throw new InvalidOperationException(
                    "A interface não iniciou. Verifique as dependências do cliente e consulte logs\\cliente.log.");
            }

            Process.Start(new ProcessStartInfo(GameUrl) { UseShellExecute = true });
            return 0;
        }
        catch (Exception error)
        {
            MessageBox.Show(
                "Não foi possível abrir o Ecos de Aethelgard.\n\n" + error.Message,
                "Ecos de Aethelgard",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return 1;
        }
    }

    private static void ValidateProject()
    {
        if (!File.Exists(Path.Combine(projectRoot, "server", "package.json"))
            || !File.Exists(Path.Combine(projectRoot, "client", "package.json")))
        {
            throw new InvalidOperationException(
                "Mantenha o arquivo Abrir Jogo.exe na pasta principal do projeto, junto das pastas client e server.");
        }
    }

    private static void StartProcess(string workingDirectory, string command, string logPath)
    {
        var startInfo = new ProcessStartInfo
        {
            FileName = Environment.GetEnvironmentVariable("ComSpec") ?? "cmd.exe",
            Arguments = "/d /c " + command + " 1>\"" + logPath + "\" 2>&1",
            WorkingDirectory = workingDirectory,
            UseShellExecute = false,
            CreateNoWindow = true,
            WindowStyle = ProcessWindowStyle.Hidden,
        };

        Process.Start(startInfo);
    }

    private static bool WaitUntilReady(string url)
    {
        var deadline = DateTime.UtcNow.AddSeconds(StartupTimeoutSeconds);
        while (DateTime.UtcNow < deadline)
        {
            if (IsReady(url)) return true;
            Thread.Sleep(500);
        }

        return IsReady(url);
    }

    private static bool IsReady(string url)
    {
        try
        {
            var request = (HttpWebRequest)WebRequest.Create(url);
            request.Method = "GET";
            request.Timeout = 1500;
            request.ReadWriteTimeout = 1500;
            request.Proxy = null;

            using (var response = (HttpWebResponse)request.GetResponse())
            {
                var status = (int)response.StatusCode;
                return status >= 200 && status < 400;
            }
        }
        catch
        {
            return false;
        }
    }
}
