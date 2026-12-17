   /* ---------- Practice terminal simulator (shared engine) ---------- */
      function TermSim(root, opts) {
        const HOME = "/Users/kayla";
        const mk = (c) => ({ type: "dir", children: c || {} });
        const f = (t) => ({ type: "file", content: t || "" });
        let fs = mk({
          Users: mk({
            kayla: mk({
              Desktop: mk({
                "todo.txt": f(
                  "- email TA about lab report\n- finish PSYC 210 reading\n- push portfolio to GitHub",
                ),
              }),
              Documents: mk({
                School: mk({
                  PSYC101: mk({
                    "lecture-01-intro.md": f(
                      "# Lecture 1: What is psychology?\nThe scientific study of behavior and mental processes.\n#psych101 #intro",
                    ),
                    "lecture-02-history.md": f(
                      "# Lecture 2: History\nWundt (1879), structuralism, functionalism, behaviorism, cognitive revolution.",
                    ),
                    "syllabus.pdf": f("[PDF binary]"),
                  }),
                  "PSYC210-Research-Methods": mk({
                    "apa-notes.md": f(
                      "# APA 7 basics\nAuthor, A. A. (Year). Title of work. Publisher.",
                    ),
                    "lab-report-draft.docx": f("[Word document]"),
                  }),
                  STAT200: mk({
                    "hw3.R": f(
                      'data <- read.csv("survey.csv")\nsummary(data)\nt.test(score ~ group, data = data)',
                    ),
                    "survey.csv": f(
                      "id,group,score\n1,control,72\n2,treatment,85\n3,control,68\n4,treatment,90",
                    ),
                  }),
                }),
                Code: mk({
                  portfolio: mk({
                    "README.md": f(
                      "# My portfolio site\nBuilt with HTML/CSS/JS. Deployed with GitHub Pages.",
                    ),
                    "index.html": f("<!doctype html><h1>Hi, I am Kayla</h1>"),
                    ".gitignore": f(".DS_Store\nnode_modules/"),
                  }),
                }),
              }),
              Downloads: mk({
                "Cognitive_Psych_Ch4.pdf": f("[PDF]"),
                "IMG_2041.HEIC": f("[image]"),
              }),
            }),
          }),
        });
        let cwd = HOME;
        const hist = [];
        let hi = 0;
        const out = root.querySelector(".ts-out"),
          inp = root.querySelector(".ts-in"),
          pr = root.querySelector(".ts-prompt");
        const shell = opts.shell || "zsh";
        const tilde = (p) =>
          p === HOME
            ? "~"
            : p.startsWith(HOME + "/")
              ? "~" + p.slice(HOME.length)
              : p;
        const promptStr = () =>
          shell === "zsh"
            ? `kayla@MacBook-Air ${tilde(cwd).split("/").pop() || "/"} %`
            : `MacBook-Air:${tilde(cwd).split("/").pop() || "/"} kayla$`;
        const setPrompt = () => {
          pr.textContent = promptStr();
        };
        function norm(p) {
          if (!p) return cwd;
          if (p === "~" || p.startsWith("~/")) p = HOME + p.slice(1);
          if (!p.startsWith("/")) p = cwd + "/" + p;
          const parts = [];
          for (const s of p.split("/")) {
            if (!s || s === ".") continue;
            if (s === "..") parts.pop();
            else parts.push(s);
          }
          return "/" + parts.join("/");
        }
        function node(p) {
          let n = fs;
          for (const s of p.split("/").filter(Boolean)) {
            if (n.type !== "dir" || !n.children[s]) return null;
            n = n.children[s];
          }
          return n;
        }
        function parent(p) {
          const i = p.lastIndexOf("/");
          return [p.slice(0, i) || "/", p.slice(i + 1)];
        }
        function esc(s) {
          return String(s).replace(
            /[&<>]/g,
            (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c],
          );
        }
        function print(html, cls) {
          const d = document.createElement("div");
          d.className = "ts-line " + (cls || "");
          d.innerHTML = html;
          out.appendChild(d);
          out.scrollTop = out.scrollHeight;
        }
        function globList(dir, pat) {
          const re = new RegExp(
            "^" +
              pat
                .replace(/[.+^$()|\\]/g, "\\$&")
                .replace(/\*/g, ".*")
                .replace(/\?/g, ".") +
              "$",
          );
          const n = node(dir);
          return n && n.type === "dir"
            ? Object.keys(n.children)
                .filter((k) => re.test(k) && !k.startsWith("."))
                .sort()
            : [];
        }
        function expand(args) {
          const r = [];
          for (const a of args) {
            if (/[*?]/.test(a) && !a.includes("/")) {
              const m = globList(cwd, a);
              if (m.length) r.push(...m);
              else {
                if (shell === "zsh")
                  throw new Error(`zsh: no matches found: ${a}`);
                r.push(a);
              }
            } else r.push(a);
          }
          return r;
        }
        function tokenize(line) {
          const t = [];
          let cur = "",
            q = null,
            has = false;
          for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (q) {
              if (c === q) q = null;
              else cur += c;
              continue;
            }
            if (c === '"' || c === "'") {
              q = c;
              has = true;
              continue;
            }
            if (c === " ") {
              if (cur || has) {
                t.push(cur);
                cur = "";
                has = false;
              }
              continue;
            }
            if (c === ">") {
              if (cur) {
                t.push(cur);
                cur = "";
              }
              if (line[i + 1] === ">") {
                t.push(">>");
                i++;
              } else t.push(">");
              continue;
            }
            if (c === "|") {
              if (cur) {
                t.push(cur);
                cur = "";
              }
              t.push("|");
              continue;
            }
            cur += c;
          }
          if (cur || has) t.push(cur);
          return t;
        }
        const docs = {
          ls: "list directory contents. -l long format, -a show hidden, -h human sizes, -t sort by time",
          cd: "change directory. cd ~ (home), cd .. (up), cd - (previous)",
          pwd: "print working directory",
          mkdir: "make directories. -p creates parents",
          touch: "create empty file / update timestamp",
          cat: "print file contents",
          echo: "print text. Use > to write to a file, >> to append",
          rm: "remove files. -r for folders. There is NO trash — be careful",
          mv: "move or rename",
          cp: "copy. -r for folders",
          head: "first lines of a file (-n 5)",
          wc: "count lines, words, chars",
          grep: "search text for a pattern. -i ignore case, -r recursive, -n line numbers",
          find: 'find files: find . -name "*.md"',
          tree: "show a folder tree (install the real one with: brew install tree)",
          open: "open with the default Mac app (open . opens Finder)",
          code: "open in VS Code (code . opens the current folder)",
          git: "version control. Try: git status",
          history: "show past commands",
          clear: "clear the screen (or ⌘K)",
        };
        const cmds = {
          help: () => {
            print(
              "Commands you can try here: " +
                Object.keys(docs)
                  .concat(["whoami", "date", "man", "which"])
                  .map((c) => `<b>${c}</b>`)
                  .join(" · "),
            );
            print(
              "Tips: ↑/↓ recall history · Tab completes names · try <b>cd Documents/School</b> then <b>ls -l</b>",
              "ts-dim",
            );
          },
          pwd: () => print(esc(cwd)),
          whoami: () => print("kayla"),
          date: () => print(esc(new Date().toString())),
          clear: () => {
            out.innerHTML = "";
          },
          history: () =>
            hist.forEach((h, i) =>
              print(`${String(i + 1).padStart(4)}  ${esc(h)}`),
            ),
          man: (a) =>
            print(
              a[0] && docs[a[0]]
                ? `<b>${a[0]}</b> — ${docs[a[0]]}  <span class="ts-dim">(press q to quit a real man page)</span>`
                : "What manual page do you want?",
            ),
          which: (a) =>
            a.forEach((c) =>
              print(
                c === "code"
                  ? "/usr/local/bin/code"
                  : c === "git"
                    ? "/usr/bin/git"
                    : c === "gh"
                      ? "/opt/homebrew/bin/gh"
                      : c === "brew"
                        ? "/opt/homebrew/bin/brew"
                        : docs[c]
                          ? "/bin/" + c
                          : `${c} not found`,
              ),
            ),
          ls: (a) => {
            const flags = a.filter((x) => x.startsWith("-")).join("");
            let targets = a.filter((x) => !x.startsWith("-"));
            if (!targets.length) targets = ["."];
            for (const t of targets) {
              const p = norm(t),
                n = node(p);
              if (!n) {
                print(`ls: ${esc(t)}: No such file or directory`, "ts-err");
                continue;
              }
              if (n.type === "file") {
                print(esc(t));
                continue;
              }
              let names = Object.keys(n.children).sort();
              if (!flags.includes("a"))
                names = names.filter((x) => !x.startsWith("."));
              else names = [".", "..", ...names];
              if (targets.length > 1) print(esc(t) + ":", "ts-dim");
              if (flags.includes("l")) {
                print("total " + names.length * 8, "ts-dim");
                names.forEach((k) => {
                  const c = n.children[k] || { type: "dir" };
                  const d = c.type === "dir";
                  const size = d
                    ? "96"
                    : flags.includes("h")
                      ? (c.content.length / 1000).toFixed(1) + "K"
                      : String(c.content.length);
                  print(
                    `${d ? "drwxr-xr-x" : "-rw-r--r--"}  1 kayla  staff  ${size.padStart(5)} Nov 15 09:41 ${d ? '<span class="ts-dir">' + esc(k) + "</span>" : esc(k)}`,
                  );
                });
              } else
                print(
                  names
                    .map((k) =>
                      (n.children[k] || { type: "dir" }).type === "dir"
                        ? `<span class="ts-dir">${esc(k)}</span>`
                        : esc(k),
                    )
                    .join("   ") || '<span class="ts-dim">(empty)</span>',
                );
            }
          },
          cd: (a) => {
            const t = a[0] || "~";
            if (t === "-") {
              const p = prev;
              prev = cwd;
              cwd = p;
              print(esc(tilde(cwd)), "ts-dim");
              return;
            }
            const p = norm(t),
              n = node(p);
            if (!n)
              return print(
                `${shell === "zsh" ? "cd: no such file or directory" : "-bash: cd: " + esc(t) + ": No such file or directory"}${shell === "zsh" ? ": " + esc(t) : ""}`,
                "ts-err",
              );
            if (n.type !== "dir")
              return print(`cd: not a directory: ${esc(t)}`, "ts-err");
            prev = cwd;
            cwd = p;
          },
          mkdir: (a) => {
            const pflag = a.includes("-p");
            a.filter((x) => x !== "-p").forEach((t) => {
              const p = norm(t);
              if (pflag) {
                let n = fs;
                p.split("/")
                  .filter(Boolean)
                  .forEach((s) => {
                    if (!n.children[s]) n.children[s] = mk();
                    n = n.children[s];
                  });
                return;
              }
              const [d, b] = parent(p),
                pn = node(d);
              if (!pn)
                return print(
                  `mkdir: ${esc(t)}: No such file or directory (try -p)`,
                  "ts-err",
                );
              if (pn.children[b])
                return print(`mkdir: ${esc(t)}: File exists`, "ts-err");
              pn.children[b] = mk();
            });
          },
          touch: (a) =>
            a.forEach((t) => {
              const [d, b] = parent(norm(t)),
                pn = node(d);
              if (!pn)
                return print(
                  `touch: ${esc(t)}: No such file or directory`,
                  "ts-err",
                );
              if (!pn.children[b]) pn.children[b] = f("");
            }),
          cat: (a) =>
            a.forEach((t) => {
              const n = node(norm(t));
              if (!n)
                return print(
                  `cat: ${esc(t)}: No such file or directory`,
                  "ts-err",
                );
              if (n.type === "dir")
                return print(`cat: ${esc(t)}: Is a directory`, "ts-err");
              print(
                esc(n.content).replace(/\n/g, "<br>") ||
                  '<span class="ts-dim">(empty file)</span>',
              );
            }),
          head: (a) => {
            let k = 10;
            const i = a.indexOf("-n");
            if (i > -1) {
              k = +a[i + 1];
              a.splice(i, 2);
            }
            a.forEach((t) => {
              const n = node(norm(t));
              if (n && n.type === "file")
                print(
                  esc(n.content.split("\n").slice(0, k).join("\n")).replace(
                    /\n/g,
                    "<br>",
                  ),
                );
              else print(`head: ${esc(t)}: No such file`, "ts-err");
            });
          },
          wc: (a) =>
            a
              .filter((x) => !x.startsWith("-"))
              .forEach((t) => {
                const n = node(norm(t));
                if (!n || n.type !== "file")
                  return print(
                    `wc: ${esc(t)}: open: No such file or directory`,
                    "ts-err",
                  );
                const c = n.content;
                print(
                  `${String(c.split("\n").length).padStart(8)}${String(c.split(/\s+/).filter(Boolean).length).padStart(8)}${String(c.length).padStart(8)} ${esc(t)}`,
                );
              }),
          echo: (a) =>
            print(
              esc(
                a
                  .join(" ")
                  .replace(/\$HOME/g, HOME)
                  .replace(
                    /\$SHELL/g,
                    shell === "zsh" ? "/bin/zsh" : "/bin/bash",
                  )
                  .replace(/\$USER/g, "kayla")
                  .replace(/\$PWD/g, cwd),
              ),
            ),
          rm: (a) => {
            const r = a.some((x) => /^-.*r/.test(x));
            a.filter((x) => !x.startsWith("-")).forEach((t) => {
              const p = norm(t),
                [d, b] = parent(p),
                pn = node(d),
                n = node(p);
              if (!n)
                return print(
                  `rm: ${esc(t)}: No such file or directory`,
                  "ts-err",
                );
              if (n.type === "dir" && !r)
                return print(
                  `rm: ${esc(t)}: is a directory (use rm -r)`,
                  "ts-err",
                );
              delete pn.children[b];
              print(
                `removed ${esc(t)} — permanently, not to the Trash`,
                "ts-dim",
              );
            });
          },
          mv: (a) => {
            if (a.length < 2) return print("usage: mv source target", "ts-err");
            const s = norm(a[0]),
              n = node(s);
            if (!n)
              return print(
                `mv: ${esc(a[0])}: No such file or directory`,
                "ts-err",
              );
            let t = norm(a[1]);
            const tn = node(t);
            if (tn && tn.type === "dir") t = t + "/" + parent(s)[1];
            const [sd, sb] = parent(s),
              [td, tb] = parent(t),
              tp = node(td);
            if (!tp) return print("mv: target folder does not exist", "ts-err");
            delete node(sd).children[sb];
            tp.children[tb] = n;
          },
          cp: (a) => {
            const r = a.some((x) => /^-.*r/.test(x));
            a = a.filter((x) => !x.startsWith("-"));
            if (a.length < 2) return print("usage: cp source target", "ts-err");
            const s = norm(a[0]),
              n = node(s);
            if (!n)
              return print(
                `cp: ${esc(a[0])}: No such file or directory`,
                "ts-err",
              );
            if (n.type === "dir" && !r)
              return print(
                `cp: ${esc(a[0])} is a directory (not copied, use -r)`,
                "ts-err",
              );
            let t = norm(a[1]);
            const tn = node(t);
            if (tn && tn.type === "dir") t = t + "/" + parent(s)[1];
            const [td, tb] = parent(t),
              tp = node(td);
            if (!tp) return print("cp: target folder does not exist", "ts-err");
            tp.children[tb] = JSON.parse(JSON.stringify(n));
          },
          tree: (a) => {
            const p = norm(a[0] || "."),
              n = node(p);
            if (!n || n.type !== "dir")
              return print("tree: not a folder", "ts-err");
            const lines = [esc(tilde(p))];
            let dc = 0,
              fc = 0;
            (function walk(n, pre) {
              const ks = Object.keys(n.children)
                .filter((k) => !k.startsWith("."))
                .sort();
              ks.forEach((k, i) => {
                const last = i === ks.length - 1,
                  c = n.children[k];
                lines.push(
                  pre +
                    (last ? "└── " : "├── ") +
                    (c.type === "dir"
                      ? '<span class="ts-dir">' + esc(k) + "</span>"
                      : esc(k)),
                );
                if (c.type === "dir") {
                  dc++;
                  walk(c, pre + (last ? "    " : "│   "));
                } else fc++;
              });
            })(n, "");
            lines.push(
              `<span class="ts-dim">\n${dc} directories, ${fc} files</span>`,
            );
            print(lines.join("<br>"));
          },
          grep: (a) => {
            const fl = a.filter((x) => x.startsWith("-")).join("");
            a = a.filter((x) => !x.startsWith("-"));
            const pat = a.shift();
            if (!pat)
              return print("usage: grep [-i] pattern file...", "ts-err");
            const re = new RegExp(
              pat.replace(/[.+^$()|\\[\]{}]/g, "\\$&"),
              fl.includes("i") ? "i" : "",
            );
            let files = a;
            if (fl.includes("r")) {
              files = [];
              (function walk(p) {
                const n = node(p);
                Object.keys(n.children).forEach((k) => {
                  const c = n.children[k];
                  const cp = p + "/" + k;
                  if (c.type === "dir") walk(cp);
                  else files.push(cp);
                });
              })(norm(a[0] || "."));
            }
            let hit = 0;
            files.forEach((t) => {
              const n = node(norm(t));
              if (!n || n.type !== "file") return;
              n.content.split("\n").forEach((ln, i) => {
                if (re.test(ln)) {
                  hit++;
                  print(
                    (files.length > 1
                      ? `<span class="ts-dir">${esc(tilde(norm(t)))}</span>:`
                      : "") +
                      (fl.includes("n") ? i + 1 + ":" : "") +
                      esc(ln).replace(
                        new RegExp(
                          re.source.replace(/&/g, "&amp;"),
                          re.flags + "g",
                        ),
                        (m) => `<mark>${m}</mark>`,
                      ),
                  );
                }
              });
            });
            if (!hit)
              print("(no matches — grep exits with status 1)", "ts-dim");
          },
          find: (a) => {
            const start = norm(a[0] && !a[0].startsWith("-") ? a[0] : ".");
            const ni = a.indexOf("-name");
            const pat = ni > -1 ? a[ni + 1] : "*";
            const re = new RegExp(
              "^" +
                pat
                  .replace(/[.+^$()|\\]/g, "\\$&")
                  .replace(/\*/g, ".*")
                  .replace(/\?/g, ".") +
                "$",
              "i",
            );
            const ti = a.indexOf("-type");
            const ty = ti > -1 ? a[ti + 1] : null;
            const base = a[0] && !a[0].startsWith("-") ? a[0] : ".";
            (function walk(p, rel) {
              const n = node(p);
              Object.keys(n.children).forEach((k) => {
                const c = n.children[k];
                const r = rel + "/" + k;
                if (
                  re.test(k) &&
                  (!ty || (ty === "d" ? c.type === "dir" : c.type === "file"))
                )
                  print(esc(r));
                if (c.type === "dir") walk(p + "/" + k, r);
              });
            })(start, base);
          },
          open: (a) =>
            print(
              `<span class="ts-dim">→ macOS would open ${esc(a[0] || "?")} ${a[0] === "." ? "in Finder" : "in its default app"} (simulated)</span>`,
            ),
          code: (a) =>
            print(
              `<span class="ts-dim">→ VS Code would open ${esc(tilde(norm(a[0] || ".")))} (simulated)</span>`,
            ),
          gh: (a) =>
            print(
              a[0] === "repo"
                ? "Showing 3 of 3 repositories in @kayla\n".replace(
                    /\n/g,
                    "<br>",
                  ) + "kayla/portfolio   kayla/psyc-stats-hw   kayla/dotfiles"
                : "gh — GitHub on the command line. Try: gh repo list, gh auth status, gh repo create",
            ),
          git: (a) => {
            const inRepo = cwd.includes("/Code/portfolio");
            const s = a[0];
            if (!s)
              return print(
                "usage: git &lt;command&gt; — try git status, git log --oneline, git branch",
              );
            if (s === "--version")
              return print("git version 2.54.0 (Apple Git-157)");
            if (!inRepo)
              return print(
                'fatal: not a git repository (or any of the parent directories): .git<br><span class="ts-dim">hint: cd ~/Documents/Code/portfolio first, or run git init</span>',
                "ts-err",
              );
            const R = {
              status:
                'On branch main<br>Your branch is up to date with \'origin/main\'.<br><br>Changes not staged for commit:<br>&nbsp;&nbsp;<span class="ts-err">modified:   index.html</span><br><br>no changes added to commit (use "git add" and/or "git commit -a")',
              log: '<span class="ts-warn">a1f3c9e</span> (HEAD -> main, origin/main) Add about section<br><span class="ts-warn">7be2d10</span> Style nav bar<br><span class="ts-warn">03c4e88</span> Initial commit',
              branch: '* <span class="ts-ok">main</span><br>&nbsp; dark-mode',
              add: "",
              commit:
                "[main 5d2e7aa] " +
                esc(a.slice(2).join(" ") || "update") +
                "<br> 1 file changed, 4 insertions(+), 1 deletion(-)",
              push: "Enumerating objects: 5, done.<br>To github.com:kayla/portfolio.git<br>&nbsp;&nbsp; a1f3c9e..5d2e7aa  main -> main",
              pull: "Already up to date.",
              diff: '<span class="ts-err">-&lt;h1&gt;Hi&lt;/h1&gt;</span><br><span class="ts-ok">+&lt;h1&gt;Hi, I am Kayla&lt;/h1&gt;</span>',
            };
            if (s in R) {
              if (R[s]) print(R[s]);
            } else
              print(
                `git: '${esc(s)}' is not simulated here, but works in your real terminal`,
                "ts-dim",
              );
          },
        };
        let prev = HOME;
        function run(line) {
          print(`<span class="ts-p">${esc(promptStr())}</span> ${esc(line)}`);
          if (!line.trim()) return;
          hist.push(line);
          hi = hist.length;
          if (line.trim() === "!!") {
            if (hist.length > 1) {
              line = hist[hist.length - 2];
              print(esc(line), "ts-dim");
            }
          }
          try {
            let t = tokenize(line.trim());
            let redir = null,
              app = false;
            const gi = t.findIndex((x) => x === ">" || x === ">>");
            if (gi > -1) {
              app = t[gi] === ">>";
              redir = t[gi + 1];
              t = t.slice(0, gi);
            }
            if (t.includes("|")) {
              return print(
                "Pipes ( | ) work in your real terminal: they send one command's output into the next. Example: <b>ls | wc -l</b> counts files.",
                "ts-dim",
              );
            }
            let [c, ...a] = t;
            a = expand(a);
            if (redir && c === "echo") {
              const [d, b] = parent(norm(redir)),
                pn = node(d);
              if (!pn) throw new Error("no such directory");
              const txt = a.join(" ");
              if (app && pn.children[b])
                pn.children[b].content +=
                  (pn.children[b].content ? "\n" : "") + txt;
              else pn.children[b] = f(txt);
              return;
            }
            if (cmds[c]) cmds[c](a);
            else if (
              shell === "zsh" &&
              node(norm(c)) &&
              node(norm(c)).type === "dir" &&
              !a.length
            ) {
              prev = cwd;
              cwd = norm(c);
              print(
                '<span class="ts-dim">(AUTO_CD: zsh changed into that folder for you)</span>',
              );
            } else
              print(
                shell === "zsh"
                  ? `zsh: command not found: ${esc(c)}`
                  : `-bash: ${esc(c)}: command not found`,
                "ts-err",
              );
          } catch (e) {
            print(esc(e.message), "ts-err");
          }
          setPrompt();
        }
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            const v = inp.value;
            inp.value = "";
            run(v);
          } else if (e.key === "ArrowUp") {
            if (hi > 0) {
              hi--;
              inp.value = hist[hi];
              e.preventDefault();
            }
          } else if (e.key === "ArrowDown") {
            if (hi < hist.length - 1) {
              hi++;
              inp.value = hist[hi];
            } else {
              hi = hist.length;
              inp.value = "";
            }
          } else if (e.key === "Tab") {
            e.preventDefault();
            const parts = inp.value.split(" ");
            const last = parts.pop();
            const sl = last.lastIndexOf("/");
            const dir = sl > -1 ? last.slice(0, sl + 1) : "";
            const stem = last.slice(sl + 1);
            const n = node(norm(dir || "."));
            if (!n || n.type !== "dir") return;
            const m = Object.keys(n.children).filter((k) => k.startsWith(stem));
            if (m.length === 1) {
              parts.push(
                dir + m[0] + (n.children[m[0]].type === "dir" ? "/" : ""),
              );
              inp.value = parts.join(" ");
            } else if (m.length > 1) print(m.join("   "), "ts-dim");
          } else if (e.key === "l" && e.ctrlKey) {
            e.preventDefault();
            out.innerHTML = "";
          } else if (e.key === "c" && e.ctrlKey) {
            print(
              `<span class="ts-p">${esc(promptStr())}</span> ${esc(inp.value)}^C`,
            );
            inp.value = "";
          } else if (e.key === "u" && e.ctrlKey) {
            e.preventDefault();
            inp.value = "";
          }
        });
        root.addEventListener("click", () => inp.focus());
        root.runCmd = (c) => {
          run(c);
          inp.focus();
        };
        setPrompt();
        print(
          opts.welcome ||
            "Practice terminal. Type <b>help</b> to begin. Nothing here touches your real Mac.",
          "ts-dim",
        );
      }

      const $ = (s) => document.querySelector(s),
        $$ = (s) => [...document.querySelectorAll(s)];
      function esc(s) {
        return String(s).replace(
          /[&<>"]/g,
          (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
        );
      }
      function toast(m) {
        const t = $("#toast");
        t.textContent = m;
        t.classList.add("show");
        clearTimeout(t._t);
        t._t = setTimeout(() => t.classList.remove("show"), 1400);
      }
      function copy(t) {
        navigator.clipboard.writeText(t).then(
          () => toast("COPIED TO CLIPBOARD"),
          () => toast("Select and press ⌘C"),
        );
      }
      function dl(n, t) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([t], { type: "text/plain" }));
        a.download = n;
        a.click();
        toast("SAVED " + n);
      }
      function addCopy() {
        $$("pre.code").forEach((p) => {
          if (p.querySelector(".copy")) return;
          const b = document.createElement("button");
          b.className = "copy";
          b.textContent = "COPY";
          b.onclick = () => {
            const c = p.cloneNode(true);
            c.querySelector(".copy").remove();
            c.querySelectorAll(".c").forEach((x) => x.remove());
            copy(c.innerText.replace(/[ \t]+$/gm, "").trim());
          };
          p.appendChild(b);
        });
      }
      /* index & progress */
      const K = "bash-manual-v1",
        S = JSON.parse(localStorage.getItem(K) || "{}"),
        secs = $$(".page section");
      $("#idx").innerHTML = secs
        .map(
          (s, i) =>
            `<a href="#${s.id}" data-id="${s.id}"><span>§${i + 1}</span>${s.dataset.t}</a>`,
        )
        .join("");
      secs.forEach((s) => {
        const c = s.querySelector(".rd");
        c.checked = !!S[s.id];
        c.onchange = () => {
          S[s.id] = c.checked;
          localStorage.setItem(K, JSON.stringify(S));
          prog();
        };
      });
      function prog() {
        const n = secs.filter((s) => S[s.id]).length;
        $("#pb").style.width = (n / secs.length) * 100 + "%";
        $("#ptxt").textContent = `${n}/${secs.length} SECTIONS COMPLETE`;
        secs.forEach((s) =>
          $(`#idx a[data-id="${s.id}"]`).classList.toggle("done", !!S[s.id]),
        );
      }
      prog();
      new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            if (e.isIntersecting)
              $$("#idx a").forEach((a) =>
                a.classList.toggle("on", a.dataset.id === e.target.id),
              );
          }),
        { rootMargin: "-35% 0px -60% 0px" },
      ).observe &&
        secs.forEach((s) =>
          new IntersectionObserver(
            (es) =>
              es.forEach((e) => {
                if (e.isIntersecting)
                  $$("#idx a").forEach((a) =>
                    a.classList.toggle("on", a.dataset.id === e.target.id),
                  );
              }),
            { rootMargin: "-35% 0px -60% 0px" },
          ).observe(s),
        );
      $$("#idx a").forEach(
        (a) => (a.onclick = () => $(".idx").classList.remove("open")),
      );
      /* sim */
      TermSim($("#term"), {
        shell: "bash",
        welcome:
          "bash 3.2 practice console. Type <b>help</b>. Nothing here touches your real Mac.",
      });
      [
        "help",
        "ls -l",
        "cd Documents/School/STAT200",
        "cat survey.csv",
        "grep -i treatment survey.csv",
        "cd ~",
        "tree Documents",
        "cd ~/Documents/Code/portfolio",
        "git status",
        "git log",
        "echo $SHELL",
        "!!",
      ].forEach((c) => {
        const b = document.createElement("button");
        b.className = "chip";
        b.textContent = c;
        b.onclick = () => $("#term").runCmd(c);
        $("#tryb").appendChild(b);
      });
      /* redirection */
      const RO = {
        cmd: [
          "keyboard",
          "screen",
          "screen",
          "Default: you type, results and errors print to the screen.",
        ],
        "cmd > out.txt": [
          "keyboard",
          "out.txt (overwrite)",
          "screen",
          "stdout goes to a file (replacing it). Errors still show on screen.",
        ],
        "cmd >> out.txt": [
          "keyboard",
          "out.txt (append)",
          "screen",
          "stdout is added to the end of the file.",
        ],
        "cmd 2> err.txt": [
          "keyboard",
          "screen",
          "err.txt",
          "Only errors go to the file — handy for logging problems.",
        ],
        "cmd > all.txt 2>&1": [
          "keyboard",
          "all.txt",
          "all.txt (via 1)",
          "Both streams into one file. Order matters: redirect stdout first, then point 2 at 1.",
        ],
        "cmd 2>/dev/null": [
          "keyboard",
          "screen",
          "/dev/null (discarded)",
          "Throw errors away silently. e.g. find / -name x 2>/dev/null",
        ],
        "cmd < in.txt": [
          "in.txt",
          "screen",
          "screen",
          "Feed a file into the command as if you typed it.",
        ],
        "a | b": [
          "keyboard",
          "→ b's stdin",
          "screen",
          "Pipe: a's stdout becomes b's stdin. stderr is NOT piped (use |& in bash 4+).",
        ],
        "cmd | tee log.txt": [
          "keyboard",
          "screen + log.txt",
          "screen",
          "tee splits output: see it and save it.",
        ],
      };
      $("#rops").innerHTML = Object.keys(RO)
        .map((k) => `<button class="chip">${esc(k)}</button>`)
        .join("");
      $$("#rops .chip").forEach(
        (b) =>
          (b.onclick = () => {
            $$("#rops .chip").forEach((x) => x.classList.toggle("on", x === b));
            const r = RO[b.textContent];
            $("#s-in-t").textContent = r[0];
            $("#s-out-t").textContent = r[1];
            $("#s-err-t").textContent = r[2];
            $("#s-cmd").textContent = b.textContent;
            $("#s-desc").textContent = r[3];
            ["in", "out", "err"].forEach((k, i) =>
              $("#s-" + k).classList.toggle(
                "lit",
                !/keyboard|^screen$/.test(r[i]),
              ),
            );
          }),
      );
      $("#rops .chip").click();
      /* pipeline */
      const CSV = `id,condition,major,score,sleep_hrs
1,control,psychology,72,6
2,treatment,psychology,85,7
3,control,biology,68,5
4,treatment,neuroscience,90,8
5,control,psychology,74,6
6,treatment,biology,88,7
7,control,sociology,65,4
8,treatment,psychology,92,8
9,control,neuroscience,70,6
10,treatment,sociology,81,7
11,control,psychology,77,7
12,treatment,psychology,89,6
13,control,biology,61,5
14,treatment,neuroscience,94,9
15,control,psychology,73,6
16,treatment,biology,84,7
17,control,neuroscience,69,5
18,treatment,psychology,87,8
19,control,sociology,66,5
20,treatment,psychology,91,8`;
      const ST = {
        "cat survey.csv": (l) => CSV.split("\n"),
        "tail -n +2": (l) => l.slice(1),
        "grep treatment": (l) => l.filter((x) => x.includes("treatment")),
        "grep control": (l) => l.filter((x) => x.includes("control")),
        "grep -v id": (l) => l.filter((x) => !x.includes("id")),
        "grep psychology": (l) => l.filter((x) => x.includes("psychology")),
        "cut -d, -f2": (l) => l.map((x) => x.split(",")[1] ?? ""),
        "cut -d, -f3": (l) => l.map((x) => x.split(",")[2] ?? ""),
        "cut -d, -f4": (l) => l.map((x) => x.split(",")[3] ?? x),
        "cut -d, -f3,4": (l) =>
          l.map((x) => x.split(",").slice(2, 4).join(",")),
        sort: (l) => [...l].sort(),
        "sort -n": (l) =>
          [...l].sort(
            (a, b) =>
              parseFloat(a.trim().split(/[ ,]/)[0]) -
              parseFloat(b.trim().split(/[ ,]/)[0]),
          ),
        "sort -nr": (l) =>
          [...l].sort(
            (a, b) =>
              parseFloat(b.trim().split(/[ ,]/)[0]) -
              parseFloat(a.trim().split(/[ ,]/)[0]),
          ),
        "sort -t, -k4 -n": (l) =>
          [...l].sort(
            (a, b) => (+a.split(",")[3] || 0) - (+b.split(",")[3] || 0),
          ),
        uniq: (l) => l.filter((x, i) => x !== l[i - 1]),
        "uniq -c": (l) => {
          const o = [];
          l.forEach((x) => {
            if (o.length && o[o.length - 1][1] === x) o[o.length - 1][0]++;
            else o.push([1, x]);
          });
          return o.map(([n, x]) => String(n).padStart(4) + " " + x);
        },
        "head -n 3": (l) => l.slice(0, 3),
        "tail -n 3": (l) => l.slice(-3),
        "wc -l": (l) => [String(l.length).padStart(8)],
        "tr a-z A-Z": (l) => l.map((x) => x.toUpperCase()),
        "awk -F, '{s+=$4} END {print s/NR}'": (l) => {
          const v = l.map((x) => +x.split(",")[3]).filter((n) => !isNaN(n));
          return [
            String(+(v.reduce((a, b) => a + b, 0) / l.length).toFixed(4)),
          ];
        },
        "sed 's/psychology/PSYC/'": (l) =>
          l.map((x) => x.replace("psychology", "PSYC")),
      };
      let pipe = ["tail -n +2", "grep treatment", "cut -d, -f4", "sort -n"];
      $("#pstages").innerHTML = Object.keys(ST)
        .filter((k) => k !== "cat survey.csv")
        .map(
          (k) => `<button class="chip" data-k="${esc(k)}">+ ${esc(k)}</button>`,
        )
        .join("");
      $$("#pstages .chip").forEach(
        (b) =>
          (b.onclick = () => {
            pipe.push(b.dataset.k);
            drawPipe();
          }),
      );
      function drawPipe() {
        $("#pipe").innerHTML =
          '<span class="stage">cat survey.csv</span>' +
          pipe
            .map(
              (p, i) =>
                `<span class="bar">|</span><span class="stage">${esc(p)}<button data-i="${i}" title="remove">×</button></span>`,
            )
            .join("");
        $$("#pipe .stage button").forEach(
          (b) =>
            (b.onclick = () => {
              pipe.splice(+b.dataset.i, 1);
              drawPipe();
            }),
        );
        let l = ST["cat survey.csv"]();
        pipe.forEach((p) => (l = ST[p](l)));
        const cmd = ["cat survey.csv", ...pipe].join(" | ");
        $("#pcmd").textContent = "$ " + cmd;
        $("#pout").textContent = l.join("\n") || "(no output)";
        $("#pout").querySelector(".copy")?.remove();
      }
      drawPipe();
      /* text tools */
      const TT = {
        grep: [
          ['grep "word" f', "lines containing word"],
          ["grep -i", "ignore case"],
          ["grep -v", "lines NOT matching"],
          ["grep -n", "show line numbers"],
          ["grep -c", "count matching lines"],
          ['grep -r "x" dir', "search every file in folder"],
          ["grep -l", "only file names"],
          ['grep -E "a|b"', "extended regex (either)"],
          ['grep -w "test"', "whole word only"],
          ["grep -A2 -B1", "2 lines after, 1 before"],
        ],
        sed: [
          ["sed 's/old/new/' f", "replace first per line"],
          ["sed 's/old/new/g' f", "replace all"],
          ["sed -i '' 's/a/b/g' f", "edit file in place (Mac)"],
          ["sed -n '5,10p' f", "print lines 5–10"],
          ["sed '/^$/d' f", "delete blank lines"],
          ["sed 's/^/> /' f", "quote every line"],
        ],
        awk: [
          ["awk '{print $1}' f", "first column (space separated)"],
          ["awk -F, '{print $2}' f", "2nd CSV column"],
          ["awk -F, '$4>80' f", "rows where column 4 > 80"],
          ["awk -F, '{s+=$4} END {print s/NR}'", "mean of column 4"],
          ["awk 'NR>1' f", "skip header"],
          [
            "awk -F, '{c[$3]++} END {for(k in c) print k, c[k]}'",
            "count per group",
          ],
        ],
        "sort/uniq": [
          ["sort f", "alphabetical"],
          ["sort -n", "numeric"],
          ["sort -r", "reverse"],
          ["sort -t, -k4 -n", "by CSV column 4"],
          ["sort -u", "sort + dedupe"],
          ["uniq", "collapse adjacent dupes (sort first!)"],
          ["uniq -c", "count dupes"],
          ["sort | uniq -c | sort -nr", "frequency table"],
        ],
        "cut/tr/wc": [
          ["cut -d, -f1,3", "columns 1 & 3"],
          ["cut -c1-10", "first 10 characters"],
          ["tr ',' '\\t'", "commas → tabs"],
          ["tr -d '\\r'", "strip Windows line endings"],
          ["tr a-z A-Z", "uppercase"],
          ["wc -l", "lines"],
          ["wc -w", "words"],
          ["paste -sd+ | bc", "sum a column of numbers"],
        ],
        other: [
          [
            "xargs",
            'turn lines into arguments: find . -name "*.tmp" | xargs rm',
          ],
          ["column -t -s,", "pretty-print CSV as table"],
          ["diff -u a b", "compare two files"],
          ["comm -12 a b", "lines common to sorted files"],
          ["jq .", "pretty-print JSON (brew install jq)"],
          ["tee", "save and display"],
          ["nl", "number lines"],
          ["rev", "reverse each line"],
        ],
      };
      $("#ttabs").innerHTML = Object.keys(TT)
        .map((k) => `<button>${k}</button>`)
        .join("");
      $$("#ttabs button").forEach(
        (b) =>
          (b.onclick = () => {
            $$("#ttabs button").forEach((x) =>
              x.classList.toggle("on", x === b),
            );
            $("#tbody").innerHTML =
              "<table>" +
              TT[b.textContent]
                .map(
                  (r) =>
                    `<tr><td><code>${esc(r[0])}</code></td><td>${esc(r[1])}</td><td><button class="chip" onclick="copy(this.dataset.c)" data-c="${esc(r[0])}">copy</button></td></tr>`,
                )
                .join("") +
              "</table>";
          }),
      );
      $("#ttabs button").click();
      /* chmod */
      const who = ["user", "group", "other"],
        bits = [
          ["r", 4],
          ["w", 2],
          ["x", 1],
        ];
      $("#perm").innerHTML =
        '<div class="h"></div>' +
        bits.map((b) => `<div class="h">${b[0]} (${b[1]})</div>`).join("") +
        who
          .map(
            (w, i) =>
              `<div class="h">${w}</div>` +
              bits
                .map(
                  (b, j) =>
                    `<div><input type="checkbox" data-w="${i}" data-b="${b[1]}" aria-label="${w} ${b[0]}"></div>`,
                )
                .join(""),
          )
          .join("");
      function setOct(o) {
        o = String(o).padStart(3, "0").slice(-3);
        $$("#perm input").forEach((c) => {
          c.checked = !!(+o[c.dataset.w] & +c.dataset.b);
        });
        drawPerm();
      }
      function drawPerm() {
        let o = [0, 0, 0];
        $$("#perm input").forEach((c) => {
          if (c.checked) o[c.dataset.w] += +c.dataset.b;
        });
        const oct = o.join("");
        const sym =
          "-" +
          o
            .map(
              (n) =>
                (n & 4 ? "r" : "-") + (n & 2 ? "w" : "-") + (n & 1 ? "x" : "-"),
            )
            .join("");
        $("#poct").textContent = oct;
        $("#psym").textContent = sym;
        if (document.activeElement !== $("#pin")) $("#pin").value = oct;
        const d = {
          755: "owner full; others read+run — scripts, folders",
          644: "owner read/write; others read — normal files",
          600: "only you can read/write — SSH keys, secrets",
          700: "only you — private folders like ~/.ssh",
          777: "everyone can do everything — almost never a good idea",
          400: "read-only, only you",
        };
        $("#pcmd2").textContent =
          `$ chmod ${oct} file\n# ${d[oct] || "custom permissions"}`;
      }
      $$("#perm input").forEach((c) => (c.onchange = drawPerm));
      $("#pin").oninput = () => {
        if (/^[0-7]{3}$/.test($("#pin").value)) setOct($("#pin").value);
      };
      setOct("644");
      /* PS1 */
      const colors = {
          none: "",
          red: "31",
          green: "32",
          yellow: "33",
          blue: "34",
          magenta: "35",
          cyan: "36",
          white: "37",
        },
        hex = {
          red: "#ff7a7a",
          green: "#9be3a3",
          yellow: "#ffd08a",
          blue: "#8cc0ff",
          magenta: "#f19cff",
          cyan: "#7fe3e3",
          white: "#fff",
          none: "#e9e3cf",
        };
      ["#ps1c1", "#ps1c2"].forEach(
        (s, i) =>
          ($(s).innerHTML = Object.keys(colors)
            .map(
              (c) =>
                `<option ${(i ? "cyan" : "magenta") === c ? "selected" : ""}>${c}</option>`,
            )
            .join("")),
      );
      const parts = [
          ["time", "\\A time"],
          ["user", "\\u user"],
          ["host", "\\h host"],
          ["path", "path"],
          ["git", "git branch"],
          ["exit", "exit status"],
          ["nl", "two lines"],
        ],
        pon = { user: 1, path: 1, git: 1 };
      $("#ps1parts").innerHTML = parts
        .map(
          (p) =>
            `<button class="chip ${pon[p[0]] ? "on" : ""}" data-k="${p[0]}">${p[1]}</button>`,
        )
        .join("");
      $$("#ps1parts .chip").forEach(
        (b) =>
          (b.onclick = () => {
            b.classList.toggle("on");
            buildPS1();
          }),
      );
      $$("#ps1c1,#ps1c2,#ps1p,#ps1s").forEach((s) => (s.onchange = buildPS1));
      function buildPS1() {
        const on = (k) => $(`#ps1parts [data-k=${k}]`).classList.contains("on");
        const c1 = $("#ps1c1").value,
          c2 = $("#ps1c2").value,
          col = (c) => (colors[c] ? `\\[\\e[${colors[c]}m\\]` : ""),
          rs = "\\[\\e[0m\\]",
          sp = (t, c) => `<span style="color:${hex[c]}">${t}</span>`;
        let p = "",
          h = "";
        if (on("exit")) {
          p += '$( [ $? = 0 ] && printf "✓" || printf "✗" ) ';
          h += sp("✓", "green") + " ";
        }
        if (on("time")) {
          p += "\\A ";
          h += "09:41 ";
        }
        if (on("user")) {
          p += col(c1) + "\\u" + rs;
          h += sp("kayla", c1);
        }
        if (on("host")) {
          p += (on("user") ? "@" : "") + col(c1) + "\\h" + rs;
          h += (on("user") ? "@" : "") + sp("MacBook-Air", c1);
        }
        if (on("user") || on("host")) {
          p += " ";
          h += " ";
        }
        if (on("path")) {
          p += col(c2) + $("#ps1p").value + rs;
          h += sp(
            $("#ps1p").value === "\\w"
              ? "~/Documents/Code/portfolio"
              : "portfolio",
            c2,
          );
        }
        if (on("git")) {
          p += '\\[\\e[33m\\]$(__git_ps1 " (%s)")' + rs;
          h += sp(" (main *)", "yellow");
        }
        if (on("nl")) {
          p += "\\n";
          h += "<br>";
        } else {
          p += " ";
          h += " ";
        }
        p += $("#ps1s").value + " ";
        h += ($("#ps1s").value === "\\$" ? "$" : $("#ps1s").value) + " ▍";
        $("#ps1prev").innerHTML = h;
        $("#ps1code").textContent =
          (on("git") ? "# needs git-prompt.sh — see §12.2\n" : "") +
          `export PS1='${p}'`;
        addCopy();
      }
      buildPS1();
      /* bash_profile generator */
      const BO = [
        ["brew", "Homebrew PATH", 1],
        ["quiet", "Silence zsh nag", 1],
        ["hist", "Big shared history", 1],
        ["srch", "↑ searches history by prefix", 1],
        ["icase", "Case-insensitive Tab", 1],
        ["color", "Colored ls & grep", 1],
        ["edit", "VS Code as $EDITOR", 1],
        ["gitp", "Git branch prompt + completion", 1],
        ["bashrc", "Also source ~/.bashrc", 0],
        ["funcs", "Student functions", 1],
        ["shopt", "Helpful shopt options", 1],
        ["b5", "bash 5 completion (after upgrade)", 0],
      ];
      $("#bpopts").innerHTML = BO.map(
        (o) =>
          `<label style="text-transform:none;letter-spacing:0;font:14px var(--body);display:flex;gap:8px"><input type="checkbox" data-k="${o[0]}" ${o[2] ? "checked" : ""}>${o[1]}</label>`,
      ).join("");
      function buildBP() {
        const on = (k) => $(`#bpopts [data-k=${k}]`).checked;
        let s = `# ~/.bash_profile — generated ${new Date().toLocaleDateString()} for Kayla\n# Apply changes:  source ~/.bash_profile\n\n`;
        if (on("brew"))
          s += `# Homebrew\neval "$(/opt/homebrew/bin/brew shellenv)"\n\n`;
        if (on("quiet")) s += `export BASH_SILENCE_DEPRECATION_WARNING=1\n\n`;
        if (on("hist"))
          s += `# History\nexport HISTSIZE=10000 HISTFILESIZE=20000\nexport HISTCONTROL=ignoreboth:erasedups\nexport HISTTIMEFORMAT="%F %T  "\nshopt -s histappend\nPROMPT_COMMAND="history -a\${PROMPT_COMMAND:+; $PROMPT_COMMAND}"\n\n`;
        if (on("srch") || on("icase")) {
          s += `# Readline\n`;
          if (on("srch"))
            s += `bind '"\\e[A": history-search-backward'\nbind '"\\e[B": history-search-forward'\n`;
          if (on("icase"))
            s += `bind 'set completion-ignore-case on'\nbind 'set show-all-if-ambiguous on'\nbind 'set colored-stats on'\n`;
          s += "\n";
        }
        if (on("shopt"))
          s += `# Shell options\nshopt -s cdspell      # fix small typos in cd\nshopt -s checkwinsize\nshopt -s nocaseglob   # *.PDF matches *.pdf\n\n`;
        if (on("color"))
          s += `# Colors\nexport CLICOLOR=1\nexport LSCOLORS=ExGxBxDxCxEgEdxbxgxcxd\nalias grep='grep --color=auto'\n\n`;
        if (on("edit"))
          s += `# Editor\nexport EDITOR="code --wait"\nexport VISUAL="$EDITOR"\n\n`;
        if (on("gitp"))
          s += `# Git completion + prompt\nGIT_CT=/Library/Developer/CommandLineTools/usr/share/git-core\n[ -f "$GIT_CT/git-completion.bash" ] && source "$GIT_CT/git-completion.bash"\n[ -f "$GIT_CT/git-prompt.sh" ] && source "$GIT_CT/git-prompt.sh"\nexport GIT_PS1_SHOWDIRTYSTATE=1 GIT_PS1_SHOWUNTRACKEDFILES=1\ntype __git_ps1 >/dev/null 2>&1 || __git_ps1() { :; }\nexport PS1='\\[\\e[35m\\]\\u\\[\\e[0m\\] \\[\\e[36m\\]\\W\\[\\e[33m\\]$(__git_ps1 " (%s)")\\[\\e[0m\\] \\$ '\n\n`;
        if (on("b5"))
          s += `# bash-completion@2 (bash 5 only)\n[[ -r "/opt/homebrew/etc/profile.d/bash_completion.sh" ]] && . "/opt/homebrew/etc/profile.d/bash_completion.sh"\n\n`;
        const al = $("#balias")
          .value.split("\n")
          .map((x) => x.trim())
          .filter((x) => x.includes("="));
        if (al.length)
          s +=
            "# Aliases\n" +
            al
              .map((l) => {
                const i = l.indexOf("=");
                return `alias ${l.slice(0, i).trim()}='${l
                  .slice(i + 1)
                  .trim()
                  .replace(/'/g, "'\\''")}'`;
              })
              .join("\n") +
            "\n\n";
        if (on("funcs"))
          s += `# Functions\nmkcd() { mkdir -p "$1" && cd "$1"; }\n# newnote PSYC210 → dated note opened in VS Code\nnewnote() { local d="$HOME/Documents/School/$1"; mkdir -p "$d"; local f="$d/$(date +%F).md"; [ -f "$f" ] || echo "# $1 — $(date '+%A, %B %d')" > "$f"; code "$f"; }\n# wordcount essay.md\nwordcount() { wc -w "$@" | tail -n 1; }\n# focus 25 → timer with spoken alert\nfocus() { local m="\${1:-25}"; echo "Focusing for $m minutes…"; sleep $((m*60)); say "Time for a break"; osascript -e 'display notification "Take five" with title "Focus done"'; }\n# extract any archive\nextract() { case "$1" in *.zip) unzip "$1";; *.tar.gz|*.tgz) tar xzf "$1";; *.tar) tar xf "$1";; *.gz) gunzip "$1";; *) echo "don't know how to extract $1";; esac; }\n\n`;
        if (on("bashrc")) s += `[ -f ~/.bashrc ] && source ~/.bashrc\n`;
        $("#bpout").textContent = s.trim() + "\n";
        addCopy();
      }
      $$("#bpopts input").forEach((i) => (i.onchange = buildBP));
      $("#balias").oninput = buildBP;
      buildBP();
      /* test ops */
      const TO = [
        [
          "-e path",
          "true if it exists (file or folder)",
          "[[ -e ~/Documents ]] && echo yes",
        ],
        ["-f path", "regular file exists", "[[ -f notes.md ]]"],
        ["-d path", "directory exists", "[[ -d ~/Documents/School ]]"],
        ["-s path", "file exists and is not empty", "[[ -s data.csv ]]"],
        [
          "-r / -w / -x",
          "readable / writable / executable",
          "[[ -x ./run.sh ]]",
        ],
        ["-L path", "is a symlink", "[[ -L link ]]"],
        ["a -nt b", "a is newer than b", "[[ notes.md -nt backup.md ]]"],
        ['-z "$s"', "string is empty", '[[ -z "$name" ]] && echo "no name"'],
        ['-n "$s"', "string is not empty", '[[ -n "$1" ]]'],
        ['"$a" == "$b"', "strings equal", '[[ "$ans" == "y" ]]'],
        ['"$s" == *.md', "pattern match (inside [[ ]])", '[[ "$f" == *.md ]]'],
        [
          '"$s" =~ regex',
          "regex match; groups in BASH_REMATCH",
          '[[ "$c" =~ ^PSYC[0-9]{3}$ ]]',
        ],
        ["-eq -ne", "numbers equal / not", "[[ $n -eq 0 ]]"],
        [
          "-lt -le -gt -ge",
          "<  <=  >  >=  (numbers)",
          "[[ $score -ge 90 ]] && echo A",
        ],
        ["(( a > b ))", "arithmetic comparison", "(( score > 89 )) && echo A"],
        ["! expr", "negate", "[[ ! -d out ]] && mkdir out"],
        ["&& ||", "and / or inside [[ ]]", "[[ -f a && -f b ]]"],
      ];
      $("#topsel").innerHTML = TO.map(
        (t, i) => `<option value="${i}">${esc(t[0])} — ${esc(t[1])}</option>`,
      ).join("");
      $("#topsel").onchange = () => {
        const t = TO[$("#topsel").value];
        $("#topout").innerHTML =
          `<b style="color:#ffd08a">${esc(t[0])}</b>  ${esc(t[1])}\n\nexample:  ${esc(t[2])}\n\n<span style="color:#8aa0c2">Use [[ ]] in bash (safer than [ ]). Spaces inside the brackets are required.</span>`;
      };
      $("#topsel").onchange();
      /* parameter expansion */
      function g2r(p, greedy, anch) {
        let r = "";
        for (const c of p) {
          r +=
            c === "*"
              ? greedy
                ? ".*"
                : ".*?"
              : c === "?"
                ? "."
                : c.replace(/[.+^$()|\\[\]{}]/g, "\\$&");
        }
        return r;
      }
      const PE = [
        ["${#var}", "length", (v) => String(v.length), "Number of characters."],
        [
          "${var#pattern}",
          "remove shortest match from start",
          (v, a) => v.replace(new RegExp("^" + g2r(a, false)), ""),
          "With */ → strips the first folder.",
        ],
        [
          "${var##pattern}",
          "remove longest match from start",
          (v, a) => v.replace(new RegExp("^" + g2r(a, true)), ""),
          "With */ → basename (just the file name).",
        ],
        [
          "${var%pattern}",
          "remove shortest match from end",
          (v, a) => {
            for (let i = v.length; i >= 0; i--) {
              if (new RegExp("^" + g2r(a, true) + "$").test(v.slice(i)))
                return v.slice(0, i);
            }
            return v;
          },
          "With .* → drops the last extension.",
        ],
        [
          "${var%%pattern}",
          "remove longest match from end",
          (v, a) => {
            for (let i = 0; i <= v.length; i++) {
              if (new RegExp("^" + g2r(a, true) + "$").test(v.slice(i)))
                return v.slice(0, i);
            }
            return v;
          },
          "With .* → drops everything after the first dot.",
        ],
        [
          "${var/pat/rep}",
          "replace first match",
          (v, a, r) => v.replace(new RegExp(g2r(a, true)), r),
          "Pattern is a glob, not a regex.",
        ],
        [
          "${var//pat/rep}",
          "replace all matches",
          (v, a, r) => v.replace(new RegExp(g2r(a, false) || "(?!)", "g"), r),
          "Try pattern / and replacement _ .",
        ],
        [
          "${var:offset:length}",
          "substring",
          (v, a, r) => {
            const o = parseInt(a) || 0;
            const s = o < 0 ? v.slice(o) : v.slice(o);
            return r !== "" ? s.slice(0, parseInt(r)) : s;
          },
          "Pattern box = offset, replacement box = length. Negative offsets need a space: ${var: -4}.",
        ],
        [
          "${var:-default}",
          "use default if empty",
          (v, a) => v || a,
          "Variable unchanged. Clear the variable box to see it work.",
        ],
        [
          "${var:=default}",
          "assign default if empty",
          (v, a) => v || a,
          "Also sets the variable.",
        ],
        [
          "${var:+alt}",
          "use alt if NOT empty",
          (v, a) => (v ? a : ""),
          "Handy for optional flags.",
        ],
        [
          "${var^^}",
          "UPPERCASE (bash 4+)",
          (v) => v.toUpperCase(),
          'On bash 3.2 use: echo "$var" | tr a-z A-Z',
        ],
        [
          "${var,,}",
          "lowercase (bash 4+)",
          (v) => v.toLowerCase(),
          "On bash 3.2 use: tr A-Z a-z",
        ],
      ];
      $("#peop").innerHTML = PE.map(
        (p, i) =>
          `<option value="${i}" ${i === 2 ? "selected" : ""}>${esc(p[0])}  ·  ${esc(p[1])}</option>`,
      ).join("");
      function drawPE() {
        const p = PE[$("#peop").value];
        let out;
        try {
          out = p[2]($("#pevar").value, $("#pearg").value, $("#perep").value);
        } catch (e) {
          out = "(invalid)";
        }
        const shown = p[0]
          .replace("pattern", $("#pearg").value)
          .replace("pat", $("#pearg").value)
          .replace("rep", $("#perep").value)
          .replace("offset", $("#pearg").value)
          .replace("length", $("#perep").value)
          .replace(/default|alt/, $("#pearg").value)
          .replace(/var/g, "file");
        $("#peout").textContent = `$ echo "${shown}"\n${out}`;
        $("#pedesc").textContent = p[3];
      }
      ["#pevar", "#pearg", "#perep"].forEach((s) => ($(s).oninput = drawPE));
      $("#peop").onchange = () => {
        const d = {
          1: "*/",
          2: "*/",
          3: ".*",
          4: ".*",
          5: ".docx",
          6: "/",
          7: "-6",
          8: "untitled",
          9: "untitled",
          10: "--verbose",
        };
        const i = +$("#peop").value;
        if (d[i] !== undefined) $("#pearg").value = d[i];
        $("#perep").value = i === 5 ? ".pdf" : i === 6 ? "_" : "";
        drawPE();
      };
      drawPE();
      /* script gen */
      const SGO = [
        ["strict", "set -euo pipefail", 1],
        ["usage", "usage/help (-h)", 1],
        ["log", "log() helper with timestamps", 1],
        ["trap", "cleanup trap", 0],
        ["deps", "check required commands", 0],
        ["color", "colored output", 0],
        ["confirm", '"are you sure?" prompt', 0],
      ];
      $("#sgopts").innerHTML = SGO.map(
        (o) =>
          `<button class="chip ${o[2] ? "on" : ""}" data-k="${o[0]}">${o[1]}</button>`,
      ).join("");
      $$("#sgopts .chip").forEach(
        (b) =>
          (b.onclick = () => {
            b.classList.toggle("on");
            buildSG();
          }),
      );
      ["#sgname", "#sgdesc", "#sgflags"].forEach(
        (s) => ($(s).oninput = buildSG),
      );
      function buildSG() {
        const on = (k) => $(`#sgopts [data-k=${k}]`).classList.contains("on");
        const n = $("#sgname").value || "script",
          d = $("#sgdesc").value,
          fl = [...new Set($("#sgflags").value.replace(/[^a-gi-zA-Z]/g, ""))];
        let s = `#!/usr/bin/env bash\n# ${n}.sh — ${d}\n# Usage: ./${n}.sh [-h]${fl.map((f) => " [-" + f + "]").join("")} [args]\n`;
        if (on("strict")) s += `set -euo pipefail\nIFS=$'\\n\\t'\n`;
        s += "\n";
        if (on("color"))
          s += `RED=$'\\e[31m'; GRN=$'\\e[32m'; YLW=$'\\e[33m'; RST=$'\\e[0m'\n`;
        if (on("log"))
          s += `log()  { printf '%s %s\\n' "$(date '+%H:%M:%S')" "$*"; }\ndie()  { ${on("color") ? 'printf "%s%s%s\\n" "$RED" "$*" "$RST" >&2' : 'echo "ERROR: $*" >&2'}; exit 1; }\n`;
        if (on("usage"))
          s += `usage() {\n  cat <<EOF\n${n} — ${d}\n\nOptions:\n  -h   show this help\n${fl.map((f) => `  -${f}   ${f === "n" ? "dry run (show what would happen)" : f === "v" ? "verbose output" : "describe this flag"}`).join("\n")}\nEOF\n}\n`;
        if (on("deps"))
          s += `for cmd in git code; do\n  command -v "$cmd" >/dev/null || ${on("log") ? "die" : '{ echo "missing $cmd"; exit 1; }'} "$cmd is required"\ndone\n`;
        if (on("trap"))
          s += `tmp=$(mktemp -d)\ncleanup() { rm -rf "$tmp"; }\ntrap cleanup EXIT\n`;
        s +=
          "\n" +
          fl
            .map(
              (f) =>
                `${f === "n" ? "DRY_RUN" : f === "v" ? "VERBOSE" : "OPT_" + f.toUpperCase()}=0`,
            )
            .join("\n") +
          (fl.length ? "\n" : "");
        s += `while getopts ":h${fl.join("")}" opt; do\n  case "$opt" in\n    h) ${on("usage") ? "usage; " : ""}exit 0 ;;\n${fl.map((f) => `    ${f}) ${f === "n" ? "DRY_RUN" : f === "v" ? "VERBOSE" : "OPT_" + f.toUpperCase()}=1 ;;`).join("\n")}\n    \\?) echo "Unknown option -$OPTARG" >&2; exit 2 ;;\n  esac\ndone\nshift $((OPTIND - 1))\n\n`;
        if (on("confirm"))
          s += `read -rp "Continue? [y/N] " ans\n[[ "$ans" =~ ^[Yy]$ ]] || exit 0\n\n`;
        s += `# --- main ---\n`;
        if (/download/i.test(n + d))
          s += `SRC="$HOME/Downloads"\nDEST="$HOME/Documents/School"\nfor f in "$SRC"/*.pdf; do\n  [ -e "$f" ] || continue\n  name=$(basename "$f")\n  course=$(echo "$name" | grep -oE 'PSYC ?[0-9]{3}|STAT ?[0-9]{3}' | tr -d ' ' | head -n1 || true)\n  [ -n "$course" ] || continue\n  ${fl.includes("v") ? '[ "$VERBOSE" -eq 1 ] && ' : ""}${on("log") ? "log" : "echo"} "$name → $course/"\n  ${fl.includes("n") ? '[ "$DRY_RUN" -eq 1 ] && continue\n  ' : ""}mkdir -p "$DEST/$course" && mv "$f" "$DEST/$course/"\ndone\n`;
        else
          s += `${on("log") ? "log" : "echo"} "Hello from ${n} with args: $*"\n`;
        $("#sgout").textContent = s;
        addCopy();
      }
      buildSG();
      /* git tabs */
      const G = {
        "Set up": `git config --global user.name "Kayla R."\ngit config --global user.email "you@example.com"\ngit config --global init.defaultBranch main\ngit config --global core.editor "code --wait"\ngit config --global core.excludesfile ~/.gitignore_global\nprintf '.DS_Store\\n.env\\nnode_modules/\\n.Rhistory\\n' > ~/.gitignore_global\ngh auth login            # GitHub.com → HTTPS → login with browser\ngh auth status`,
        "SSH key": `ssh-keygen -t ed25519 -C "you@example.com"   # Enter for default path, set a passphrase\neval "$(ssh-agent -s)"\nmkdir -p ~/.ssh && chmod 700 ~/.ssh\nprintf 'Host github.com\\n  AddKeysToAgent yes\\n  UseKeychain yes\\n  IdentityFile ~/.ssh/id_ed25519\\n' >> ~/.ssh/config\nssh-add --apple-use-keychain ~/.ssh/id_ed25519\ngh ssh-key add ~/.ssh/id_ed25519.pub --title "MacBook Air M4"\nssh -T git@github.com\n# switch an existing repo to SSH:\ngit remote set-url origin git@github.com:USER/REPO.git`,
        "New repo": `mkdir psyc-research-tools && cd psyc-research-tools\ngit init\necho "# PSYC research tools" > README.md\ncode .\ngit add -A\ngit commit -m "Initial commit"\ngh repo create psyc-research-tools --private --source=. --remote=origin --push\ngh repo view --web`,
        Clone: `cd ~/Documents/Code\ngh repo clone USER/REPO          # or: git clone https://github.com/USER/REPO.git\ncd REPO && code .\n# fork someone else's project and clone your copy:\ngh repo fork OWNER/REPO --clone`,
        "Daily loop": `git pull                       # start of session\ngit status -sb\ngit diff                       # review before staging\ngit add -p                     # stage chunk-by-chunk (y/n for each)\ngit commit -m "Explain what and why"\ngit push\ngit log --oneline --graph -10`,
        "Branch & PR": `git switch -c feature/dark-mode\n# …work, add, commit…\ngit push -u origin feature/dark-mode\ngh pr create --fill --web       # opens PR form in browser\ngh pr status\ngh pr checks                   # CI status\ngh pr merge --squash --delete-branch\ngit switch main && git pull`,
        Undo: `git restore file              # discard unstaged edits\ngit restore --staged file     # unstage\ngit commit --amend            # fix last commit (before push)\ngit reset --soft HEAD~1       # uncommit, keep changes staged\ngit reset --hard HEAD~1       # DANGER: delete last commit + changes\ngit revert HASH               # safe undo for pushed commits\ngit stash / git stash pop     # shelve work\ngit reflog                    # find "lost" commits`,
        Conflicts: `git pull                       # "CONFLICT (content): Merge conflict in index.html"\ngit status                     # lists "both modified" files\ncode .                         # VS Code highlights <<<<<<< ======= >>>>>>>\n# click Accept Current / Incoming / Both, or open the 3-way Merge Editor\ngit add index.html\ngit commit                     # finishes the merge\n# bail out entirely:\ngit merge --abort`,
        "GitHub Pages": `# publish a static site (portfolio) for free\ngit switch main\ngh api -X POST repos/{owner}/{repo}/pages -f "source[branch]=main" -f "source[path]=/"\n# or: GitHub → repo → Settings → Pages → Branch: main / root\ngh browse --settings\n# site appears at https://USER.github.io/REPO/`,
      };
      $("#gtabs").innerHTML = Object.keys(G)
        .map((k) => `<button>${k}</button>`)
        .join("");
      $$("#gtabs button").forEach(
        (b) =>
          (b.onclick = () => {
            $$("#gtabs button").forEach((x) =>
              x.classList.toggle("on", x === b),
            );
            $("#gbody").innerHTML =
              `<pre class="code">${esc(G[b.textContent]).replace(/(#[^\n]*)/g, '<span class="c">$1</span>')}</pre>`;
            addCopy();
          }),
      );
      $("#gtabs button").click();
      /* cron */
      const CP = {
        "every 15 min": ["*/15", "*", "*", "*", "*"],
        "weekdays 8am": ["0", "8", "*", "*", "1-5"],
        "Sunday 9pm": ["0", "21", "*", "*", "0"],
        "1st of month": ["0", "12", "1", "*", "*"],
        "every hour": ["0", "*", "*", "*", "*"],
        "Mon/Wed/Fri 7:30": ["30", "7", "*", "*", "1,3,5"],
      };
      $("#cpre").innerHTML = Object.keys(CP)
        .map((k) => `<button class="chip">${k}</button>`)
        .join("");
      $$("#cpre .chip").forEach(
        (b) =>
          (b.onclick = () => {
            CP[b.textContent].forEach(
              (v, i) =>
                ($(["#cm", "#ch", "#cdm", "#cmo", "#cdw"][i]).value = v),
            );
            drawCron();
          }),
      );
      const DOW = [
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ],
        MON = [
          "",
          "January",
          "February",
          "March",
          "April",
          "May",
          "June",
          "July",
          "August",
          "September",
          "October",
          "November",
          "December",
        ];
      function fmt(f, names) {
        if (f === "*") return null;
        if (f.startsWith("*/")) return "every " + f.slice(2);
        return f
          .split(",")
          .map((p) =>
            p.includes("-")
              ? p
                  .split("-")
                  .map((x) => (names ? names[+x] : x))
                  .join("–")
              : names
                ? names[+p] || p
                : p,
          )
          .join(", ");
      }
      function drawCron() {
        const v = ["#cm", "#ch", "#cdm", "#cmo", "#cdw"].map(
          (s) => $(s).value.trim() || "*",
        );
        $("#cout").textContent =
          `$ crontab -e\n${v.join(" ")} ${$("#ccmd").value}`;
        let h = "Runs ";
        const [m, hr, dm, mo, dw] = v;
        if (hr === "*" && m.startsWith("*/"))
          h += `every ${m.slice(2)} minutes`;
        else if (hr === "*") h += `every hour at minute ${m}`;
        else if (/^\d+$/.test(hr) && /^\d+$/.test(m)) {
          const H = +hr;
          h += `at ${H % 12 || 12}:${m.padStart(2, "0")} ${H < 12 ? "AM" : "PM"}`;
        } else h += `at minute ${m}, hour ${fmt(hr)}`;
        if (dw !== "*") h += ` on ${fmt(dw, DOW)}`;
        if (dm !== "*") h += ` on day ${fmt(dm)} of the month`;
        if (mo !== "*") h += ` in ${fmt(mo, MON)}`;
        if (dw === "*" && dm === "*") h += " every day";
        $("#chuman").textContent = h + ".";
      }
      ["#cm", "#ch", "#cdm", "#cmo", "#cdw", "#ccmd"].forEach(
        (s) => ($(s).oninput = drawCron),
      );
      drawCron();
      /* recipes */
      const R = [
        [
          "Study",
          "Word count for an essay, excluding the YAML header",
          "awk '/^---$/{c++;next} c>=2 || c==0' essay.md | wc -w",
        ],
        [
          "Study",
          "Pomodoro: 25 on, 5 off, 4 rounds",
          'for i in 1 2 3 4; do sleep 1500; say "Break $i"; sleep 300; say "Back to work"; done',
        ],
        [
          "Study",
          "One folder per week, bash 3.2 friendly",
          "for i in $(seq -w 1 15); do mkdir -p ~/Documents/School/PSYC330/week-$i; done",
        ],
        [
          "Study",
          "Find every note that mentions a theorist",
          'grep -ril "vygotsky" ~/Documents/School',
        ],
        [
          "Study",
          "Markdown essay → Word (needs pandoc)",
          "pandoc essay.md -o essay.docx",
        ],
        [
          "Study",
          "Lecture recording: stay awake for 90 min",
          "caffeinate -dimsu -t 5400",
        ],
        [
          "Data",
          "Peek at a Qualtrics/SPSS CSV export as a table",
          "head -n 15 survey.csv | column -t -s,",
        ],
        [
          "Data",
          "How many responses (minus header)?",
          "tail -n +2 survey.csv | wc -l",
        ],
        [
          "Data",
          "Count responses per condition",
          "cut -d, -f2 survey.csv | tail -n +2 | sort | uniq -c",
        ],
        [
          "Data",
          "Mean of column 4",
          "awk -F, 'NR>1 {s+=$4; n++} END {print s/n}' survey.csv",
        ],
        [
          "Data",
          "Strip Windows line endings from a CSV",
          "tr -d '\\r' < raw.csv > clean.csv",
        ],
        ["Data", "Run R homework from terminal", "Rscript hw3.R"],
        [
          "Files",
          "Sort lecture PDFs from Downloads",
          "mv ~/Downloads/*PSYC101*.pdf ~/Documents/School/PSYC101/",
        ],
        [
          "Files",
          "Replace spaces with dashes in file names",
          'for f in *\\ *; do mv "$f" "${f// /-}"; done',
        ],
        [
          "Files",
          "Lowercase every file name (bash 3.2)",
          'for f in *; do mv "$f" "$(echo "$f" | tr A-Z a-z)"; done',
        ],
        [
          "Files",
          "Batch-convert iPhone HEIC photos",
          'for f in *.HEIC; do sips -s format jpeg "$f" --out "${f%.HEIC}.jpg"; done',
        ],
        [
          "Files",
          "Find the 10 largest files in your home",
          "find ~ -type f -size +100M -exec du -h {} + 2>/dev/null | sort -hr | head",
        ],
        [
          "Files",
          "Back up the Obsidian vault",
          'zip -rq ~/Desktop/vault-$(date +%F).zip ~/Documents/MyVault -x "*.DS_Store"',
        ],
        [
          "Code",
          "Serve a folder at localhost:8000",
          "python3 -m http.server 8000",
        ],
        [
          "Code",
          "Python virtual env for a class project",
          "python3 -m venv .venv && source .venv/bin/activate && pip install pandas",
        ],
        [
          "Code",
          "Kill whatever is on port 3000",
          "lsof -ti :3000 | xargs kill",
        ],
        [
          "Code",
          "Open every file changed in the last commit in VS Code",
          "git diff --name-only HEAD~1 | xargs code",
        ],
        ["Code", "List your GitHub repos", "gh repo list --limit 100"],
        [
          "Code",
          "Search all your repos for a phrase",
          'gh search code "t.test" --owner @me',
        ],
        [
          "Mac",
          "Battery cycle count & condition",
          'system_profiler SPPowerDataType | grep -E "Cycle Count|Condition|Maximum Capacity"',
        ],
        ["Mac", "Speed test your Wi-Fi", "networkQuality"],
        [
          "Mac",
          "Say something when a long command finishes",
          'long_command; say "done"',
        ],
        ["Mac", "Copy the current path", "pwd | pbcopy"],
        [
          "Mac",
          "Desktop notification",
          'osascript -e \'display notification "Quiz at 2pm" with title "PSYC 210"\'',
        ],
        [
          "Mac",
          "Show/hide hidden files in Finder",
          "defaults write com.apple.finder AppleShowAllFiles -bool true && killall Finder",
        ],
      ];
      let rs = "All";
      const RC = ["All", ...new Set(R.map((r) => r[0]))];
      $("#rch").innerHTML = RC.map(
        (c) => `<button class="chip ${c === "All" ? "on" : ""}">${c}</button>`,
      ).join("");
      $$("#rch .chip").forEach(
        (b) =>
          (b.onclick = () => {
            rs = b.textContent;
            $$("#rch .chip").forEach((x) => x.classList.toggle("on", x === b));
            drawR();
          }),
      );
      function drawR() {
        $("#rlist").innerHTML = R.filter((r) => rs === "All" || r[0] === rs)
          .map(
            (r) =>
              `<h4>${esc(r[1])} <span class="m" style="font-size:11px;color:var(--orange)">[${r[0].toUpperCase()}]</span></h4><pre class="code">${esc(r[2])}</pre>`,
          )
          .join("");
        addCopy();
      }
      drawR();
      /* cheat */
      const C = [
        ["nav", "pwd", "print working dir"],
        ["nav", "ls -lahG", "list all, colored"],
        ["nav", "cd -", "previous dir"],
        ["nav", "pushd / popd", "dir stack"],
        ["nav", "open .", "Finder here"],
        ["files", "mkdir -p", "nested dirs"],
        ["files", "cp -R", "copy dir"],
        ["files", "mv", "move/rename"],
        ["files", "rm -i", "delete w/ confirm"],
        ["files", "ln -s", "symlink"],
        ["files", "touch", "new empty file"],
        ["files", "du -sh *", "sizes"],
        ["files", "df -h", "disk free"],
        ["view", "cat", "print"],
        ["view", "less", "pager"],
        ["view", "head / tail", "ends of file"],
        ["view", "tail -f", "follow"],
        ["view", "wc -w", "word count"],
        ["find", "find . -name", "by name"],
        ["find", "find . -mtime -1", "modified today"],
        ["find", "grep -rn", "search text"],
        ["find", "mdfind", "Spotlight"],
        ["find", "which / type", "locate command"],
        ["text", "sort | uniq -c", "frequency"],
        ["text", "cut -d, -f2", "CSV column"],
        ["text", "sed 's/a/b/g'", "replace"],
        ["text", "sed -i '' …", "in-place (Mac)"],
        ["text", "awk -F, '{print $1}'", "column"],
        ["text", "tr a-z A-Z", "uppercase"],
        ["text", "column -t -s,", "CSV table"],
        ["text", "diff -u", "compare"],
        ["text", "xargs", "lines → args"],
        ["io", ">", "write"],
        ["io", ">>", "append"],
        ["io", "2>", "errors to file"],
        ["io", "> f 2>&1", "all to file"],
        ["io", "2>/dev/null", "discard errors"],
        ["io", "|", "pipe"],
        ["io", "tee", "show + save"],
        ["io", "<<EOF", "heredoc"],
        ["io", "$(cmd)", "substitution"],
        ["io", "&& / ||", "and / or"],
        ["io", "echo $?", "exit code"],
        ["hist", "⌃R", "search history"],
        ["hist", "!!", "last cmd"],
        ["hist", "!$", "last arg"],
        ["hist", "^a^b", "quick replace"],
        ["hist", "history | grep x", "find old cmd"],
        ["proc", "⌃C / ⌃Z", "stop / pause"],
        ["proc", "fg / bg / jobs", "job control"],
        ["proc", "cmd &", "background"],
        ["proc", "ps aux | grep x", "find process"],
        ["proc", "kill / killall", "stop process"],
        ["proc", "top -o cpu", "monitor"],
        ["proc", "nohup", "survive logout"],
        ["perm", "chmod +x", "executable"],
        ["perm", "chmod 644", "rw-r--r--"],
        ["perm", "chmod 755", "rwxr-xr-x"],
        ["perm", "sudo", "admin"],
        ["perm", "chown", "owner"],
        ["vars", "export X=1", "env var"],
        ["vars", "env", "list env"],
        ["vars", "echo $PATH", "search path"],
        ["vars", "unset X", "remove var"],
        ["vars", "${v:-def}", "default"],
        ["vars", "${v##*/}", "basename"],
        ["vars", "${v%.*}", "strip extension"],
        ["script", "#!/usr/bin/env bash", "shebang"],
        ["script", "set -euo pipefail", "strict mode"],
        ["script", '"$@"', "all args"],
        ["script", "[[ -f f ]]", "file test"],
        ["script", "getopts", "parse flags"],
        ["script", "trap … EXIT", "cleanup"],
        ["script", "read -rp", "prompt input"],
        ["script", "shellcheck x.sh", "lint"],
        ["git", "git status -sb", "short status"],
        ["git", "git add -p", "stage hunks"],
        ["git", "git commit -m", "commit"],
        ["git", "git push / pull", "sync"],
        ["git", "git switch -c", "new branch"],
        ["git", "git log --oneline --graph", "history"],
        ["git", "git restore", "discard"],
        ["git", "git reset --soft HEAD~1", "uncommit"],
        ["git", "git revert", "safe undo"],
        ["git", "git stash", "shelve"],
        ["git", "git reflog", "rescue"],
        ["gh", "gh auth login", "sign in"],
        ["gh", "gh repo create --source=. --push", "publish"],
        ["gh", "gh pr create --fill", "pull request"],
        ["gh", "gh pr checkout N", "test a PR"],
        ["gh", "gh issue create", "new issue"],
        ["gh", "gh browse", "open on web"],
        ["code", "code .", "open folder"],
        ["code", "code -g f:N", "go to line"],
        ["code", "code --diff a b", "diff"],
        ["code", "⌃`", "toggle terminal"],
        ["code", "⌘\\", "split terminal"],
        ["brew", "brew install", "tool"],
        ["brew", "brew install --cask", "app"],
        ["brew", "brew upgrade", "update all"],
        ["brew", "brew doctor", "diagnose"],
        ["mac", "pbcopy / pbpaste", "clipboard"],
        ["mac", "caffeinate -d", "stay awake"],
        ["mac", "say", "speak"],
        ["mac", "pmset -g batt", "battery"],
        ["mac", "networkQuality", "speed test"],
        ["mac", "sw_vers", "macOS version"],
        ["net", "curl -O url", "download"],
        ["net", "ping -c 3 host", "reachability"],
        ["net", "ssh user@host", "remote shell"],
        ["net", "lsof -i :PORT", "who uses port"],
        ["help", "man cmd", "manual"],
        ["help", "help cd", "bash builtin help"],
        ["help", "cmd --help", "usage"],
        ["help", "tldr cmd", "examples (brew)"],
      ];
      let cs = "all";
      const CC = ["all", ...new Set(C.map((c) => c[0]))];
      $("#cc").innerHTML = CC.map(
        (c) => `<button class="chip ${c === "all" ? "on" : ""}">${c}</button>`,
      ).join("");
      $$("#cc .chip").forEach(
        (b) =>
          (b.onclick = () => {
            cs = b.textContent;
            $$("#cc .chip").forEach((x) => x.classList.toggle("on", x === b));
            drawC();
          }),
      );
      function drawC() {
        const q = $("#cf").value.toLowerCase();
        $("#ct tbody").innerHTML = C.filter(
          (c) =>
            (cs === "all" || c[0] === cs) &&
            c.join(" ").toLowerCase().includes(q),
        )
          .map(
            (c) =>
              `<tr><td><code style="cursor:copy" onclick="copy(this.textContent)">${esc(c[1])}</code></td><td>${esc(c[2])}</td><td class="m" style="font-size:12px;color:var(--orange)">${c[0].toUpperCase()}</td></tr>`,
          )
          .join("");
      }
      $("#cf").oninput = drawC;
      drawC();
      /* faults */
      const FL = [
        [
          "-bash: brew: command not found",
          'Homebrew isn\'t on your PATH. Add <code>eval "$(/opt/homebrew/bin/brew shellenv)"</code> to <code>~/.bash_profile</code> and open a new tab.',
        ],
        [
          "-bash: ./script.sh: Permission denied",
          "<code>chmod +x script.sh</code>, or run it as <code>bash script.sh</code>.",
        ],
        [
          "bad interpreter: /bin/bash^M",
          "The file has Windows line endings. <code>tr -d '\\r' &lt; script.sh &gt; fixed.sh</code>, or in VS Code click \"CRLF\" in the status bar → LF.",
        ],
        [
          "declare: -A: invalid option",
          "Associative arrays need bash 4+. Your <code>/bin/bash</code> is 3.2 — upgrade (§11) and use <code>#!/usr/bin/env bash</code>.",
        ],
        [
          "Operation not permitted (Desktop/Documents)",
          "macOS privacy protection. System Settings → Privacy &amp; Security → Files and Folders (or Full Disk Access) → enable Terminal and/or Visual Studio Code.",
        ],
        [
          "I changed .bash_profile and nothing happened",
          "Run <code>source ~/.bash_profile</code> or open a new tab. If you put it in <code>~/.bashrc</code>, make sure <code>.bash_profile</code> sources <code>.bashrc</code>.",
        ],
        [
          "My prompt wraps weirdly / overwrites itself",
          "Every color code in PS1 must be wrapped in <code>\\[ … \\]</code>. Use the builder in §8.",
        ],
        [
          "Unexpected end of file / syntax error near unexpected token",
          "Usually a missing <code>fi</code>, <code>done</code>, <code>esac</code>, closing quote, or a missing <code>;</code> before <code>then</code>/<code>do</code>. Run <code>bash -n script.sh</code> to check syntax, and <code>shellcheck</code> for details.",
        ],
        [
          "Variables with spaces break my loop",
          'Quote them: <code>"$file"</code>, and loop with <code>for f in *</code> rather than <code>for f in $(ls)</code>.',
        ],
        [
          'git: "Please tell me who you are"',
          '<code>git config --global user.name "…"</code> and <code>user.email "…"</code>.',
        ],
        [
          'git push: "Authentication failed" / "Support for password authentication was removed"',
          "GitHub needs a token or SSH key. Easiest: <code>gh auth login</code> → HTTPS → browser. Then <code>gh auth setup-git</code>.",
        ],
        [
          'git: "refusing to merge unrelated histories"',
          "You created a repo on GitHub with a README and locally too. <code>git pull origin main --allow-unrelated-histories</code>, resolve, commit.",
        ],
        [
          "I'm stuck in vim",
          '<kbd>Esc</kbd> then <code>:q!</code> Return (quit) or <code>:wq</code> (save). Then set <code>git config --global core.editor "code --wait"</code>.',
        ],
        [
          "xcrun: error: invalid active developer path",
          "After a macOS update: <code>xcode-select --install</code>.",
        ],
        [
          "code: command not found",
          "In VS Code: <kbd>⌘⇧P</kbd> → \"Shell Command: Install 'code' command in PATH\".",
        ],
        [
          "Command hangs with a > prompt",
          "Unclosed quote or bracket. Type the missing <code>\"</code> / <code>'</code> / <code>)</code>, or <kbd>⌃C</kbd>.",
        ],
      ];
      $("#faults").innerHTML = FL.map(
        (f) =>
          `<details><summary>${esc(f[0])}</summary><div>${f[1]}</div></details>`,
      ).join("");
      /* quiz */
      const Q = [
        ['x="psych"\necho "${#x}"', ["5", "6", "psych", "${#x}"], 0],
        [
          'f="notes.final.md"\necho "${f%.*}"',
          ["notes", "notes.final", "md", "final.md"],
          1,
        ],
        [
          'f="notes.final.md"\necho "${f%%.*}"',
          ["notes", "notes.final", ".md", "notes.md"],
          0,
        ],
        ['p="a/b/c.txt"\necho "${p##*/}"', ["a/b", "c", "c.txt", "a"], 2],
        [
          "echo \"$HOME\" vs echo '$HOME'\n# what does the single-quoted one print?",
          ["/Users/kaylareitenbaugh", "$HOME", "nothing", "an error"],
          1,
        ],
        ["false && echo A || echo B", ["A", "B", "A B", "nothing"], 1],
        [
          'arr=(PSYC STAT BIO)\necho "${arr[1]}"',
          ["PSYC", "STAT", "BIO", "PSYC STAT BIO"],
          1,
        ],
        ["echo $(( 7 / 2 ))", ["3.5", "3", "4", "error"], 1],
        [
          "ls nosuchfile 2>/dev/null; echo $?",
          ["0", "1", "nothing", "an error message"],
          1,
        ],
        ["echo {a,b}{1,2}", ["a1 b2", "a1 a2 b1 b2", "{a,b}{1,2}", "ab12"], 1],
        ['printf "%05.1f\\n" 3.14159', ["3.1", "003.1", "03.14", "3.14159"], 1],
        ['x=; echo "${x:-empty}"', ["(blank)", "x", "empty", ":-empty"], 2],
        ['echo "a b c" | wc -w', ["1", "3", "5", "a b c"], 1],
        [
          "n=5; [[ $n -gt 3 ]] && echo big",
          ["big", "nothing", "5", "error"],
          0,
        ],
        [
          "Which file does a new Mac Terminal tab read for bash?",
          ["~/.bashrc only", "~/.bash_profile", "~/.zshrc", "/etc/bashrc only"],
          1,
        ],
        [
          "Which makes a script runnable?",
          ["chmod 644", "chmod +x", "chown +x", "sudo run"],
          1,
        ],
        [
          "Undo the last LOCAL commit but keep changes?",
          [
            "git revert HEAD",
            "git reset --soft HEAD~1",
            "git restore .",
            "git push -f",
          ],
          1,
        ],
        [
          "Open the current folder in VS Code?",
          ["vscode .", "code .", "open -code", "code ~"],
          1,
        ],
      ];
      let qi = 0,
        qs = 0,
        qorder = [];
      function startQ() {
        qorder = Q.map((_, i) => i)
          .sort(() => Math.random() - 0.5)
          .slice(0, 15);
        qi = 0;
        qs = 0;
        drawQ();
      }
      function drawQ() {
        if (qi >= qorder.length) {
          $("#quiz").innerHTML =
            `<div class="qq">Score: ${qs}/${qorder.length}\n${qs >= 13 ? "Certified operator." : qs >= 9 ? "Solid. Review the ones you missed." : "Keep practicing — try the console in §2."}</div><button class="btn" onclick="startQ()">Retake</button>`;
          return;
        }
        const q = Q[qorder[qi]];
        $("#quiz").innerHTML =
          `<div class="m" style="font-size:12px;color:var(--muted)">QUESTION ${qi + 1} / ${qorder.length} · SCORE ${qs}</div><div class="qq">${esc(q[0])}</div><div class="ans">${q[1].map((a, i) => `<button data-i="${i}">${String.fromCharCode(65 + i)}. ${esc(a)}</button>`).join("")}</div>`;
        $$("#quiz .ans button").forEach(
          (b) =>
            (b.onclick = () => {
              const ok = +b.dataset.i === q[2];
              if (ok) qs++;
              $$("#quiz .ans button").forEach((x) => {
                x.disabled = true;
                if (+x.dataset.i === q[2]) x.classList.add("right");
              });
              if (!ok) b.classList.add("wrong");
              setTimeout(
                () => {
                  qi++;
                  drawQ();
                },
                ok ? 700 : 1600,
              );
            }),
        );
      }
      startQ();
      /* finder */
      const ALL = [
        ...C.map((c) => ({ c: c[1], d: c[2] + " · " + c[0] })),
        ...R.map((r) => ({ c: r[2], d: r[1] })),
        ...Object.entries(TT).flatMap(([k, v]) =>
          v.map((x) => ({ c: x[0], d: x[1] + " · " + k })),
        ),
        ...TO.map((t) => ({ c: t[2], d: t[1] })),
      ];
      let fl = [],
        fsel = 0;
      function openFinder() {
        $("#finder").classList.add("open");
        $("#fin").value = "";
        $("#fin").focus();
        drawF();
      }
      function closeFinder() {
        $("#finder").classList.remove("open");
      }
      function drawF() {
        const w = $("#fin").value.toLowerCase().split(/\s+/).filter(Boolean);
        fl = ALL.filter((a) =>
          w.every((x) => (a.c + " " + a.d).toLowerCase().includes(x)),
        ).slice(0, 40);
        fsel = Math.max(0, Math.min(fsel, fl.length - 1));
        $("#fres").innerHTML =
          fl
            .map(
              (a, i) =>
                `<div class="r ${i === fsel ? "sel" : ""}" data-i="${i}"><code>${esc(a.c)}</code><small>${esc(a.d)}</small></div>`,
            )
            .join("") || '<div class="r"><small>No match</small></div>';
        $$("#fres .r[data-i]").forEach(
          (r) =>
            (r.onclick = () => {
              copy(fl[r.dataset.i].c);
              closeFinder();
            }),
        );
      }
      $("#fin").oninput = () => {
        fsel = 0;
        drawF();
      };
      $("#fin").onkeydown = (e) => {
        if (e.key === "ArrowDown") {
          fsel++;
          drawF();
          e.preventDefault();
        }
        if (e.key === "ArrowUp") {
          fsel--;
          drawF();
          e.preventDefault();
        }
        if (e.key === "Enter" && fl[fsel]) {
          copy(fl[fsel].c);
          closeFinder();
        }
        if (e.key === "Escape") closeFinder();
      };
      document.addEventListener("keydown", (e) => {
        if (
          e.key === "/" &&
          !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
        ) {
          e.preventDefault();
          openFinder();
        }
      });
      addCopy();
