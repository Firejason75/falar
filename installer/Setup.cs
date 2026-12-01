// Falar setup + uninstaller (one source file, C# 5 so Windows' built-in compiler can build it).
// Same idea as VOID's installer, but Falar is its own app with its own folder, name and data.
// Setup.exe carries the whole app (payload.zip, embedded) and installs it:
//   - "Just for me" -> %LOCALAPPDATA%\Programs\Falar (no admin)
//   - "Everyone on this PC" -> %ProgramFiles%\Falar (asks Windows for admin)
// Your progress never goes in the program folder: it lives in %APPDATA%\Falar.
// Built with /define:UNINSTALLER it becomes Uninstall.exe (no payload) that removes it again.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Security.Principal;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Falar Setup")]
[assembly: AssemblyProduct("Falar")]
[assembly: AssemblyCompany("Dosse")]

namespace FalarSetup
{
    static class C
    {
        public const string App = "Falar";
        public const string Exe = "Falar.exe";
        public static readonly Color Bg = Color.FromArgb(10, 12, 15);
        public static readonly Color Panel = Color.FromArgb(20, 25, 32);
        public static readonly Color Text = Color.FromArgb(223, 229, 234);
        public static readonly Color Muted = Color.FromArgb(136, 147, 160);
        public static readonly Color Accent = Color.FromArgb(31, 157, 99);   // Portugal green
        public static readonly Color Red = Color.FromArgb(198, 52, 63);
        public static readonly Color Gold = Color.FromArgb(217, 169, 58);
        public const string UninstKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Falar";

        public static bool IsAdmin()
        {
            try { return new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator); }
            catch { return false; }
        }
        public static string Q(string s) { return "\"" + s.Replace("\"", "") + "\""; }
        public static string UserData() { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), App); }
        public static string Version()
        {
            try { return File.ReadAllText(Path.Combine(Path.GetDirectoryName(Application.ExecutablePath), "version.txt")).Trim(); } catch { }
            var a = Assembly.GetExecutingAssembly().GetCustomAttributes(typeof(AssemblyInformationalVersionAttribute), false);
            return a.Length > 0 ? ((AssemblyInformationalVersionAttribute)a[0]).InformationalVersion : "";
        }
        // .lnk files through Windows' own scripting object (no extra references needed)
        public static object Shell() { return Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); }
        public static object Lnk(object shell, string path) { return shell.GetType().InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { path }); }
        public static string Get(object o, string p) { try { return (string)o.GetType().InvokeMember(p, BindingFlags.GetProperty, null, o, null) ?? ""; } catch { return ""; } }
        public static void Set(object o, string p, object v) { o.GetType().InvokeMember(p, BindingFlags.SetProperty, null, o, new object[] { v }); }
        public static void Save(object o) { o.GetType().InvokeMember("Save", BindingFlags.InvokeMethod, null, o, null); }

        public static string Desktop(bool all) { return Environment.GetFolderPath(all ? Environment.SpecialFolder.CommonDesktopDirectory : Environment.SpecialFolder.DesktopDirectory); }
        public static string StartMenu(bool all) { return Environment.GetFolderPath(all ? Environment.SpecialFolder.CommonPrograms : Environment.SpecialFolder.Programs); }

        // Closes Falar if it runs from this folder: first politely (so it saves), then for real.
        public static void CloseRunning(string root)
        {
            if (string.IsNullOrEmpty(root)) return;
            var r = Path.GetFullPath(root).TrimEnd('\\').ToLowerInvariant() + "\\";
            var procs = Procs(r).ToList();
            if (procs.Count == 0) return;
            foreach (var p in procs) { try { if (p.MainWindowHandle != IntPtr.Zero) p.CloseMainWindow(); } catch { } }
            for (int i = 0; i < 24 && Procs(r).Any(); i++) Thread.Sleep(250);
            foreach (var p in Procs(r).ToList()) { try { if (!p.HasExited) { p.Kill(); p.WaitForExit(3000); } } catch { } }
            Thread.Sleep(500);
        }
        static IEnumerable<Process> Procs(string r)
        {
            foreach (var p in Process.GetProcesses())
            {
                string file = null;
                try { file = p.MainModule.FileName; } catch { continue; }
                if (file != null && file.ToLowerInvariant().StartsWith(r)) yield return p;
            }
        }
        // Deletes shortcuts in a folder that point into the Falar folder
        public static void RemoveShortcuts(string dir, string root)
        {
            if (!Directory.Exists(dir) || string.IsNullOrEmpty(root)) return;
            var r = root.TrimEnd('\\').ToLowerInvariant();
            object sh = null; try { sh = Shell(); } catch { return; }
            foreach (var f in Directory.GetFiles(dir, "*.lnk"))
            {
                try
                {
                    var l = Lnk(sh, f);
                    var t = (Get(l, "TargetPath") + " " + Get(l, "Arguments")).ToLowerInvariant();
                    if (t.Contains(r)) File.Delete(f);
                }
                catch { }
            }
        }
        public static Label L(string text, float size, bool bold, Color color)
        {
            return new Label { Text = text, AutoSize = true, ForeColor = color, BackColor = Color.Transparent, Font = new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular) };
        }
        public static Button B(string text, bool primary)
        {
            var b = new Button { Text = text, FlatStyle = FlatStyle.Flat, ForeColor = primary ? Color.FromArgb(4, 19, 12) : C.Text, BackColor = primary ? C.Accent : C.Panel, Font = new Font("Segoe UI", 9.5f, primary ? FontStyle.Bold : FontStyle.Regular), Size = new Size(110, 34), Cursor = Cursors.Hand };
            b.FlatAppearance.BorderColor = primary ? C.Accent : Color.FromArgb(37, 45, 55);
            return b;
        }
        public static CheckBox Ck(string text, bool on)
        {
            return new CheckBox { Text = text, Checked = on, AutoSize = true, ForeColor = C.Text, BackColor = Color.Transparent, Font = new Font("Segoe UI", 9.5f) };
        }
        public static Icon AppIcon()
        {
            try { return Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { return null; }
        }
    }

    // Dark window with the Falar header; pages are panels swapped in the middle
    class Shell : Form
    {
        protected Panel Body;
        protected Panel Foot;
        public Shell(string title)
        {
            Text = title; ClientSize = new Size(600, 400); FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen; BackColor = C.Bg; ForeColor = C.Text; Font = new Font("Segoe UI", 9.5f);
            var ic = C.AppIcon(); if (ic != null) Icon = ic;
            var head = new Panel { Dock = DockStyle.Top, Height = 74, BackColor = C.Panel };
            head.Paint += (s, e) =>
            {
                var g = e.Graphics;
                g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                using (var br = new SolidBrush(C.Accent)) g.FillRectangle(br, 0, head.Height - 3, head.Width / 3, 3);
                using (var br = new SolidBrush(C.Red)) g.FillRectangle(br, head.Width / 3, head.Height - 3, head.Width - head.Width / 3, 3);
                // the Falar logo: green and red tile with the gold sphere
                using (var br = new SolidBrush(C.Accent)) g.FillRectangle(br, 20, 18, 20, 38);
                using (var br = new SolidBrush(C.Red)) g.FillRectangle(br, 40, 18, 18, 38);
                using (var br = new SolidBrush(C.Gold)) g.FillEllipse(br, 30, 29, 16, 16);
                using (var pen = new Pen(C.Panel, 2)) g.DrawEllipse(pen, 30, 29, 16, 16);
            };
            var t = C.L("Falar", 16, true, C.Text); t.Location = new Point(70, 13); head.Controls.Add(t);
            var v = C.L("European Portuguese · Setup · version " + C.Version(), 9, false, C.Muted); v.Location = new Point(73, 44); head.Controls.Add(v);
            Foot = new Panel { Dock = DockStyle.Bottom, Height = 58, BackColor = C.Panel };
            Body = new Panel { Dock = DockStyle.Fill, Padding = new Padding(28, 20, 28, 10), BackColor = C.Bg };
            Controls.Add(Body); Controls.Add(Foot); Controls.Add(head);
        }
        protected void Page(params Control[] cs)
        {
            Body.Controls.Clear();
            int y = 18;
            foreach (var c in cs) { c.Location = new Point(28 + (c.Tag is int ? (int)c.Tag : 0), y); Body.Controls.Add(c); y += c.Height + (c is Label && ((Label)c).Font.Bold ? 10 : 8); }
        }
        protected void Buttons(params Button[] bs)
        {
            Foot.Controls.Clear();
            int x = Foot.Width - 16;
            for (int i = bs.Length - 1; i >= 0; i--) { x -= bs[i].Width; bs[i].Location = new Point(x, 12); Foot.Controls.Add(bs[i]); x -= 10; }
        }
        protected static Label Para(string text, int width)
        {
            var l = C.L(text, 9.5f, false, C.Muted); l.AutoSize = false; l.Size = new Size(width, 10);
            using (var g = Graphics.FromHwnd(IntPtr.Zero)) l.Height = (int)Math.Ceiling(g.MeasureString(text, l.Font, width).Height) + 4;
            return l;
        }
    }

#if !UNINSTALLER
    class Options
    {
        public bool AllUsers;
        public string Dir;
        public bool DesktopIcon = true, StartMenu = true;
        public bool Elevated;       // restarted with admin rights: skip the questions
        public bool AutoUpdate;     // started by Falar's updater: no questions, update the installed copy and reopen it

        public string ToArgs()
        {
            return string.Join(" ", new[] { "/elevated", AutoUpdate ? "/autoupdate" : "", AllUsers ? "/allusers" : "/me", "/dir " + C.Q(Dir), "/desktop " + (DesktopIcon ? 1 : 0), "/startmenu " + (StartMenu ? 1 : 0) });
        }
        public static Options Parse(string[] a)
        {
            var o = new Options();
            for (int i = 0; i < a.Length; i++)
            {
                var k = a[i].ToLowerInvariant(); var v = i + 1 < a.Length ? a[i + 1] : "";
                if (k == "/elevated") o.Elevated = true;
                else if (k == "/autoupdate") o.AutoUpdate = true;
                else if (k == "/allusers") o.AllUsers = true;
                else if (k == "/me") o.AllUsers = false;
                else if (k == "/dir") { o.Dir = v; i++; }
                else if (k == "/desktop") { o.DesktopIcon = v == "1"; i++; }
                else if (k == "/startmenu") { o.StartMenu = v == "1"; i++; }
            }
            return o;
        }
        public static string DefaultDir(bool all)
        {
            return all ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), C.App)
                       : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", C.App);
        }
    }

    class SetupForm : Shell
    {
        Options O;
        string existingDir; // Falar is already installed here (update)
        string hideMenu;
        public SetupForm(Options o) : base("Falar Setup")
        {
            O = o;
            Load += (s, e) => { if (O.AutoUpdate) Auto(); else if (O.Elevated) Install(); else Welcome(); };
        }

        // Started by Falar's own updater: same install, same choices, no questions
        void Auto()
        {
            bool all;
            var d = FindInstalled(out all);
            if (d == null) { O.AutoUpdate = false; Welcome(); return; }
            O.Dir = d; O.AllUsers = all;
            O.DesktopIcon = File.Exists(Path.Combine(C.Desktop(all), C.App + ".lnk"));
            O.StartMenu = File.Exists(Path.Combine(C.StartMenu(all), C.App + ".lnk"));
            if (all && !C.IsAdmin())
            {
                try { Process.Start(new ProcessStartInfo(Application.ExecutablePath, O.ToArgs()) { UseShellExecute = true, Verb = "runas" }); }
                catch { MessageBox.Show(this, "The update needs admin rights because Falar is installed for everyone on this PC. Try again from Falar when you can click Yes.", C.App); }
                Close(); return;
            }
            Install();
        }

        static string FindInstalled(out bool all)
        {
            all = false;
            foreach (var hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
            {
                try
                {
                    using (var k = hive.OpenSubKey(C.UninstKey))
                    {
                        if (k == null) continue;
                        var d = k.GetValue("InstallLocation") as string;
                        if (!string.IsNullOrEmpty(d) && File.Exists(Path.Combine(d, "installed.json"))) { all = hive == Registry.LocalMachine; return d; }
                    }
                }
                catch { }
            }
            return null;
        }

        void Welcome()
        {
            bool all;
            existingDir = FindInstalled(out all);
            if (existingDir != null) { O.AllUsers = all; O.Dir = existingDir; }
            var h = C.L(existingDir != null ? "Update Falar" : "Bem-vindo!", 14, true, C.Text);
            var p = Para(existingDir != null
                ? "Falar is already installed in\n" + existingDir + "\n\nSetup will update it to version " + C.Version() + ". Your progress, streak and phrases from Lety stay where they are."
                : "This installs Falar, your app for learning European Portuguese: the way they speak in Portugal, not Brazil.\n\nLessons, review, listening practice and Lety mode. Your progress stays on this PC.", 540);
            Page(h, p);
            var next = C.B(existingDir != null ? "Update" : "Next  ›", true);
            var cancel = C.B("Cancel", false); cancel.Click += (s, e) => Close();
            next.Click += (s, e) => Choices(existingDir != null);
            Buttons(cancel, next); AcceptButton = next;
        }

        void Choices(bool update)
        {
            var h = C.L(update ? "Update options" : "Where and how", 14, true, C.Text);
            var me = new RadioButton { Text = "Just for me  (recommended, no admin needed)", AutoSize = true, Checked = !O.AllUsers, ForeColor = C.Text, Font = new Font("Segoe UI", 9.5f), Enabled = !update };
            var all = new RadioButton { Text = "Everyone on this PC  (Windows will ask for admin)", AutoSize = true, Checked = O.AllUsers, ForeColor = C.Text, Font = new Font("Segoe UI", 9.5f), Enabled = !update };
            var dir = new TextBox { Width = 430, Text = O.Dir ?? Options.DefaultDir(O.AllUsers), BackColor = C.Panel, ForeColor = C.Text, BorderStyle = BorderStyle.FixedSingle, ReadOnly = update };
            var browse = C.B("Browse…", false); browse.Size = new Size(90, 26); browse.Enabled = !update;
            var row = new Panel { Size = new Size(540, 28), BackColor = Color.Transparent };
            dir.Location = new Point(0, 2); browse.Location = new Point(442, 0); row.Controls.Add(dir); row.Controls.Add(browse);
            EventHandler scope = (s, e) => { if (!dir.Modified) dir.Text = Options.DefaultDir(all.Checked); };
            me.CheckedChanged += scope; all.CheckedChanged += scope;
            browse.Click += (s, e) =>
            {
                using (var f = new FolderBrowserDialog { Description = "Pick a folder. Falar goes in a \"Falar\" folder inside it." })
                    if (f.ShowDialog(this) == DialogResult.OK) { dir.Text = Path.Combine(f.SelectedPath, C.App); dir.Modified = true; }
            };
            var dsk = C.Ck("Desktop shortcut", O.DesktopIcon);
            var sm = C.Ck("Start menu shortcut", O.StartMenu);
            var ctl = new List<Control> { h };
            if (!update) { ctl.Add(me); ctl.Add(all); ctl.Add(row); }
            ctl.Add(dsk); ctl.Add(sm);
            Page(ctl.ToArray());
            var back = C.B("‹  Back", false); back.Click += (s, e) => Welcome();
            var go = C.B(update ? "Update" : "Install", true);
            go.Click += (s, e) =>
            {
                var d = dir.Text.Trim();
                try { d = Path.GetFullPath(d); } catch { MessageBox.Show(this, "That folder name doesn't work. Pick another.", C.App); return; }
                if (!update && Directory.Exists(d) && Directory.EnumerateFileSystemEntries(d).Any() && !File.Exists(Path.Combine(d, "installed.json")))
                { MessageBox.Show(this, "That folder already has other files in it. Pick an empty folder (or one that doesn't exist yet), so nothing of yours gets overwritten.", C.App); return; }
                O.Dir = d; O.AllUsers = all.Checked; O.DesktopIcon = dsk.Checked; O.StartMenu = sm.Checked;
                if (O.AllUsers && !C.IsAdmin())
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo(Application.ExecutablePath, O.ToArgs()) { UseShellExecute = true, Verb = "runas" });
                        Close();
                    }
                    catch { MessageBox.Show(this, "Windows didn't give Setup admin rights, so it can't install for everyone. Pick \"Just for me\" or try again.", C.App); }
                    return;
                }
                Install();
            };
            Buttons(back, go); AcceptButton = go;
        }

        ProgressBar bar; Label status;
        void Install()
        {
            var h = C.L("Installing…", 14, true, C.Text);
            status = Para("Getting ready", 540); status.Height = 40;
            bar = new ProgressBar { Width = 540, Height = 18, Style = ProgressBarStyle.Continuous };
            Page(h, bar, status);
            Buttons();
            ControlBox = false;
            var th = new Thread(() =>
            {
                string err = null;
                try { DoInstall(); } catch (Exception ex) { err = ex.Message; }
                BeginInvoke((Action)(() => { ControlBox = true; if (err != null) Failed(err); else if (O.AutoUpdate) AutoDone(); else Done(); }));
            });
            th.IsBackground = true; th.Start();
        }
        void Say(string s, int pct)
        {
            BeginInvoke((Action)(() => { status.Text = s; if (pct >= 0) bar.Value = Math.Max(0, Math.Min(100, pct)); }));
        }

        void DoInstall()
        {
            var dir = O.Dir;
            Say("Closing Falar if it's open…", 2);
            C.CloseRunning(dir);
            // unpack over the old version, file by file (folders are never deleted, files are overwritten)
            Directory.CreateDirectory(dir);
            var full = Path.GetFullPath(dir).TrimEnd('\\') + "\\";
            var keep = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
            {
                if (s == null) throw new Exception("This Setup.exe is missing the app. Build it again.");
                using (var zip = new ZipArchive(s, ZipArchiveMode.Read))
                {
                    var entries = zip.Entries.Where(en => en.Name != "").ToList();
                    long total = Math.Max(1, entries.Sum(en => en.Length)), done = 0;
                    int lastPct = -1;
                    foreach (var e in entries)
                    {
                        var target = Path.GetFullPath(Path.Combine(dir, e.FullName.Replace('/', '\\')));
                        if (!target.StartsWith(full, StringComparison.OrdinalIgnoreCase)) continue; // never outside the folder
                        keep.Add(target);
                        Directory.CreateDirectory(Path.GetDirectoryName(target));
                        for (int tries = 0; ; tries++)
                        {
                            try { e.ExtractToFile(target, true); break; }
                            catch (Exception ex)
                            {
                                if (tries == 4) C.CloseRunning(dir);
                                if (tries >= 20) throw new Exception("Couldn't update " + target + ". Close Falar and try again. (" + ex.Message + ")");
                                Say("Waiting for Falar to let go of its files…", -1);
                                Thread.Sleep(500);
                            }
                        }
                        done += e.Length;
                        int pct = 8 + (int)(done * 80 / total);
                        if (pct != lastPct) { lastPct = pct; Say("Copying files… " + e.Name, pct); }
                    }
                }
            }
            // files the old version had that this one doesn't: remove them (best effort)
            Say("Tidying up…", 89);
            foreach (var f in Directory.GetFiles(dir, "*", SearchOption.AllDirectories))
            {
                var n = Path.GetFileName(f);
                if (keep.Contains(f) || n.Equals("installed.json", StringComparison.OrdinalIgnoreCase) || n.Equals("Uninstall.exe", StringComparison.OrdinalIgnoreCase)) continue;
                try { File.Delete(f); } catch { }
            }
            foreach (var d in Directory.GetDirectories(dir, "*", SearchOption.AllDirectories).OrderByDescending(x => x.Length))
            {
                try { if (!Directory.EnumerateFileSystemEntries(d).Any()) Directory.Delete(d); } catch { }
            }
            Say("Finishing…", 92);
            var exe = Path.Combine(dir, "desktop", "electron", C.Exe);
            var json = "{\r\n  \"version\": \"" + C.Version() + "\",\r\n  \"scope\": \"" + (O.AllUsers ? "all" : "user") + "\",\r\n  \"installedAt\": \"" + DateTime.UtcNow.ToString("o") + "\"\r\n}\r\n";
            File.WriteAllText(Path.Combine(dir, "installed.json"), json);
            File.WriteAllText(Path.Combine(dir, "version.txt"), C.Version());
            // shortcuts
            var desk = C.Desktop(O.AllUsers); var menu = C.StartMenu(O.AllUsers);
            var sh = C.Shell();
            Action<string> mk = folder =>
            {
                var l = C.Lnk(sh, Path.Combine(folder, C.App + ".lnk"));
                C.Set(l, "TargetPath", exe);
                C.Set(l, "Arguments", C.Q(Path.Combine(dir, "desktop")));
                C.Set(l, "WorkingDirectory", Path.Combine(dir, "desktop"));
                C.Set(l, "IconLocation", Path.Combine(dir, "desktop", "icon.ico") + ",0");
                C.Set(l, "Description", "Falar · European Portuguese");
                C.Save(l);
            };
            if (O.DesktopIcon) mk(desk); else { try { File.Delete(Path.Combine(desk, C.App + ".lnk")); } catch { } }
            Directory.CreateDirectory(menu);
            mk(menu); // always: it's also how Setup opens Falar at the end without admin rights
            if (!O.StartMenu) hideMenu = Path.Combine(menu, C.App + ".lnk");
            // Apps & features entry
            var hive = O.AllUsers ? Registry.LocalMachine : Registry.CurrentUser;
            using (var k = hive.CreateSubKey(C.UninstKey))
            {
                k.SetValue("DisplayName", C.App);
                k.SetValue("DisplayVersion", C.Version());
                k.SetValue("Publisher", "Dosse");
                k.SetValue("DisplayIcon", Path.Combine(dir, "desktop", "icon.ico"));
                k.SetValue("InstallLocation", dir);
                k.SetValue("UninstallString", C.Q(Path.Combine(dir, "Uninstall.exe")));
                k.SetValue("QuietUninstallString", C.Q(Path.Combine(dir, "Uninstall.exe")) + " /quiet");
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                k.SetValue("EstimatedSize", (int)(DirSize(dir) / 1024), RegistryValueKind.DWord);
                k.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
            }
            Say("Done", 100);
        }

        static long DirSize(string d)
        {
            long n = 0;
            try { foreach (var f in Directory.EnumerateFiles(d, "*", SearchOption.AllDirectories)) { try { n += new FileInfo(f).Length; } catch { } } } catch { }
            return n;
        }

        void Done()
        {
            var h = C.L("Falar is installed", 14, true, C.Text);
            var p = Para("Installed in " + O.Dir + "\nYour progress lives in " + C.UserData() + "\n\nTip: for the real Portugal accent, add the Portuguese (Portugal) voice in Windows: Settings → Time & language → Speech → Add voices.", 540);
            var open = C.Ck("Open Falar now", true);
            Page(h, p, open);
            var fin = C.B("Finish", true);
            fin.Click += (s, e) =>
            {
                var lnk = Path.Combine(C.StartMenu(O.AllUsers), C.App + ".lnk");
                if (open.Checked)
                {
                    // started through Explorer, so Falar runs as you (not as admin) even after an "Everyone" install
                    try { Process.Start(new ProcessStartInfo("explorer.exe", C.Q(lnk)) { UseShellExecute = false }); } catch { }
                }
                if (hideMenu != null) { var path = hideMenu; new Thread(() => { Thread.Sleep(4000); try { File.Delete(path); } catch { } }).Start(); Thread.Sleep(open.Checked ? 4200 : 0); }
                Close();
            };
            Buttons(fin); AcceptButton = fin;
        }
        void AutoDone()
        {
            Page(C.L("Updated to " + C.Version(), 14, true, C.Text), Para("Opening Falar…", 540));
            try { Process.Start(new ProcessStartInfo("explorer.exe", C.Q(Path.Combine(C.StartMenu(O.AllUsers), C.App + ".lnk"))) { UseShellExecute = false }); } catch { }
            var t = new System.Windows.Forms.Timer { Interval = 2500 };
            t.Tick += (s, e) => { t.Stop(); if (hideMenu != null) { try { File.Delete(hideMenu); } catch { } } Close(); };
            t.Start();
        }
        void Failed(string err)
        {
            var h = C.L("Something went wrong", 14, true, C.Red);
            var p = Para(err + "\n\nNothing of yours was deleted. Close Falar if it's open and run Setup again.", 540);
            Page(h, p);
            var close = C.B("Close", true); close.Click += (s, e) => Close();
            Buttons(close);
        }
    }
#else
    class UninstallForm : Shell
    {
        string dir; bool all; bool quiet; bool removed;
        public UninstallForm(bool quiet) : base("Uninstall Falar")
        {
            this.quiet = quiet;
            dir = Path.GetDirectoryName(Application.ExecutablePath);
            try { all = File.ReadAllText(Path.Combine(dir, "installed.json")).Contains("\"scope\": \"all\""); } catch { }
            Load += (s, e) => { if (quiet) { Remove(false); Close(); } else Ask(); };
        }
        void Ask()
        {
            var h = C.L("Uninstall Falar?", 14, true, C.Text);
            var p = Para("This removes the app from\n" + dir + "\nand its shortcuts.", 540);
            var wipe = C.Ck("Also delete my progress (lessons, streak, phrases from Lety)", false);
            var note = Para("Leave this off to keep your progress in " + C.UserData() + " for when you install Falar again.", 520); note.Tag = 20;
            Page(h, p, wipe, note);
            var cancel = C.B("Cancel", false); cancel.Click += (s, e) => Close();
            var go = C.B("Uninstall", true);
            go.Click += (s, e) =>
            {
                try { Remove(wipe.Checked); }
                catch (Exception ex) { MessageBox.Show(this, "Couldn't remove everything: " + ex.Message, C.App); }
                Page(C.L("Falar was removed", 14, true, C.Text), Para(wipe.Checked ? "Your progress was deleted too." : "Your progress is still in " + C.UserData() + ".", 540));
                var ok = C.B("Close", true); ok.Click += (s2, e2) => Close(); Buttons(ok);
            };
            Buttons(cancel, go);
        }
        void Remove(bool wipeData)
        {
            C.CloseRunning(dir);
            foreach (var d in new[] { C.Desktop(false), C.StartMenu(false), C.Desktop(true), C.StartMenu(true) }) C.RemoveShortcuts(d, dir);
            try { (all ? Registry.LocalMachine : Registry.CurrentUser).DeleteSubKeyTree(C.UninstKey, false); } catch { }
            if (wipeData) { try { Directory.Delete(C.UserData(), true); } catch { } }
            foreach (var d in Directory.GetDirectories(dir)) { try { Directory.Delete(d, true); } catch { } }
            var me = Application.ExecutablePath;
            foreach (var f in Directory.GetFiles(dir)) { if (!string.Equals(f, me, StringComparison.OrdinalIgnoreCase)) { try { File.Delete(f); } catch { } } }
            removed = true;
        }
        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            base.OnFormClosed(e);
            // this program can't delete itself while it runs: a hidden cmd removes the folder a moment after we exit
            if (removed) try { Process.Start(new ProcessStartInfo("cmd.exe", "/c ping 127.0.0.1 -n 3 >nul & rmdir /s /q " + C.Q(dir)) { CreateNoWindow = true, UseShellExecute = false, WorkingDirectory = Path.GetTempPath() }); } catch { }
        }
    }
#endif

    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            try { Directory.SetCurrentDirectory(Path.GetTempPath()); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
#if UNINSTALLER
            bool quiet = args.Any(a => a.Equals("/quiet", StringComparison.OrdinalIgnoreCase));
            var d = Path.GetDirectoryName(Application.ExecutablePath);
            // safety: only ever remove a folder Setup made (it has installed.json and the app in it)
            if (!File.Exists(Path.Combine(d, "installed.json")) || !File.Exists(Path.Combine(d, "index.html")))
            {
                if (!quiet) MessageBox.Show("This doesn't look like an installed Falar folder, so nothing was removed.\n\n" + d, C.App);
                return;
            }
            bool all = false; try { all = File.ReadAllText(Path.Combine(d, "installed.json")).Contains("\"scope\": \"all\""); } catch { }
            if (all && !C.IsAdmin())
            {
                try { Process.Start(new ProcessStartInfo(Application.ExecutablePath, string.Join(" ", args)) { UseShellExecute = true, Verb = "runas" }); } catch { }
                return;
            }
            Application.Run(new UninstallForm(quiet));
#else
            Application.Run(new SetupForm(Options.Parse(args)));
#endif
        }
    }
}
