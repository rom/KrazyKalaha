#!/usr/bin/env bash
# Installs Krazy Kalaha as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [-b BINARY] [-p PORT] [-n] [-S] [-A]
#        sudo scripts/install.sh --uninstall
#   -b BINARY   server binary                       (default: ./bin/krazykalaha, see 'make build')
#   -p PORT     port written into a new /etc/krazykalaha/krazykalaha.json (default: 8080)
#   -n          do not enable/start the service
#   -S          skip the SELinux module
#   -A          skip the AppArmor profile
#   -h          this help
#
# What it does:
#   * creates the system user and group "krazykalaha"
#   * installs the binary to /usr/local/bin/krazykalaha (root owned, 0755)
#   * creates /etc/krazykalaha/krazykalaha.json (if absent) from configs/krazykalaha.json
#     with data-dir /var/lib/krazykalaha and listen 127.0.0.1, plus /etc/krazykalaha/tls
#   * creates /var/lib/krazykalaha (krazykalaha:krazykalaha, 0700)
#   * installs deploy/systemd/* (service + certificate reload path unit)
#   * loads the SELinux module (SELinux enabled and policy devel files present)
#     or the AppArmor profile (AppArmor enabled)
#   * enables and starts krazykalaha.service
# Configuration and data are kept on --uninstall.
set -euo pipefail

usage() { sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; }

root=$(cd "$(dirname "$0")/.." && pwd)
units=(krazykalaha.service krazykalaha-certs-reload.path krazykalaha-certs-reload.service)

if [ "${1:-}" = "--uninstall" ]; then
  [ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
  systemctl disable --now krazykalaha.service krazykalaha-certs-reload.path 2>/dev/null || true
  for u in "${units[@]}"; do rm -f "/etc/systemd/system/$u"; done
  systemctl daemon-reload
  rm -f /usr/local/bin/krazykalaha
  rm -rf /usr/local/share/doc/krazykalaha
  if command -v semodule >/dev/null && grep -qw krazykalaha < <(semodule -l 2>/dev/null); then semodule -r krazykalaha || true; fi
  if [ -f /etc/apparmor.d/usr.local.bin.krazykalaha ]; then
    apparmor_parser -R /etc/apparmor.d/usr.local.bin.krazykalaha 2>/dev/null || true
    rm -f /etc/apparmor.d/usr.local.bin.krazykalaha
  fi
  echo "Uninstalled. Configuration (/etc/krazykalaha) and data (/var/lib/krazykalaha) were kept."
  exit 0
fi

bin=$root/bin/krazykalaha port=8080 start=1 selinux=1 apparmor=1
while getopts "b:p:nSAh" o; do
  case "$o" in
    b) bin=$OPTARG ;;
    p) port=$OPTARG ;;
    n) start=0 ;;
    S) selinux=0 ;;
    A) apparmor=0 ;;
    h) usage; exit 0 ;;
    *) usage >&2; exit 1 ;;
  esac
done
shift $((OPTIND - 1))
[ $# -eq 0 ] || { echo "unexpected argument: $1" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
[ -x "$bin" ] || { echo "binary $bin not found; run 'make build' first" >&2; exit 1; }
[[ "$port" =~ ^[0-9]+$ ]] && [ "$port" -ge 1 ] && [ "$port" -le 65535 ] || { echo "invalid port: $port" >&2; exit 1; }
command -v systemctl >/dev/null || { echo "systemd is required" >&2; exit 1; }

if ! getent group krazykalaha >/dev/null; then groupadd --system krazykalaha; fi
if ! id krazykalaha >/dev/null 2>&1; then
  useradd --system --gid krazykalaha --no-create-home --home-dir /var/lib/krazykalaha \
    --shell "$(command -v nologin || echo /bin/false)" --comment "Krazy Kalaha" krazykalaha
  echo "created system user krazykalaha"
fi

install -o root -g root -m 0755 "$bin" /usr/local/bin/krazykalaha
install -d -o root -g root -m 0755 /usr/local/share/doc/krazykalaha
for f in INSTALL.md SECURITY.md; do
  [ -f "$root/docs/$f" ] && install -m 0644 "$root/docs/$f" /usr/local/share/doc/krazykalaha/
done

install -d -o root -g krazykalaha -m 0750 /etc/krazykalaha
install -d -o root -g krazykalaha -m 0750 /etc/krazykalaha/tls
install -d -o krazykalaha -g krazykalaha -m 0700 /var/lib/krazykalaha
for f in /etc/krazykalaha/tls/*.pem; do
  [ -e "$f" ] || continue
  chown root:krazykalaha "$f"
  case "$f" in */ca.pem|*/fullchain.pem) chmod 0644 "$f" ;; *) chmod 0640 "$f" ;; esac
done
if [ ! -f /etc/krazykalaha/krazykalaha.json ]; then
  # the example config with production paths; TLS stays off until certificates exist
  /usr/local/bin/krazykalaha -config "$root/configs/krazykalaha.json" -data-dir /var/lib/krazykalaha \
    -listen 127.0.0.1 -port "$port" -tls-cert "" -tls-key "" -http-redirect-port 0 -acme-webroot "" \
    -web-dir "" -print-config > /etc/krazykalaha/krazykalaha.json.new
  chown root:krazykalaha /etc/krazykalaha/krazykalaha.json.new
  chmod 0640 /etc/krazykalaha/krazykalaha.json.new
  mv /etc/krazykalaha/krazykalaha.json.new /etc/krazykalaha/krazykalaha.json
  echo "created /etc/krazykalaha/krazykalaha.json"
fi
setpriv=()
command -v setpriv >/dev/null && setpriv=(setpriv --reuid=krazykalaha --regid=krazykalaha --init-groups --)
"${setpriv[@]}" /usr/local/bin/krazykalaha -config /etc/krazykalaha/krazykalaha.json -check-config

for u in "${units[@]}"; do install -m 0644 "$root/deploy/systemd/$u" "/etc/systemd/system/$u"; done

if [ "$selinux" -eq 1 ] && command -v selinuxenabled >/dev/null && selinuxenabled; then
  if [ -f /usr/share/selinux/devel/Makefile ]; then
    "$root/deploy/selinux/build.sh" "$port"
  else
    echo "SELinux is enabled but selinux-policy-devel is missing; krazykalaha runs without its own SELinux domain." >&2
  fi
elif [ "$apparmor" -eq 1 ] && [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
  install -m 0644 "$root/deploy/apparmor/usr.local.bin.krazykalaha" /etc/apparmor.d/usr.local.bin.krazykalaha
  apparmor_parser -r /etc/apparmor.d/usr.local.bin.krazykalaha
  echo "AppArmor profile loaded (krazykalaha)"
fi

systemctl daemon-reload
if [ "$start" -eq 1 ]; then
  systemctl enable krazykalaha.service
  systemctl restart krazykalaha.service
  if [ -f /etc/krazykalaha/tls/fullchain.pem ]; then systemctl enable --now krazykalaha-certs-reload.path; fi
  systemctl --no-pager status krazykalaha.service | head -5 || true
fi
cat <<MSG

Installed. Next steps:
  * edit /etc/krazykalaha/krazykalaha.json and: systemctl restart krazykalaha
  * HTTPS: scripts/gen-selfsigned-cert.sh -o /etc/krazykalaha/tls -g krazykalaha
           or scripts/letsencrypt.sh -d your.host.name
  * security exposure report: systemd-analyze security krazykalaha.service
  * logs: journalctl -u krazykalaha -f
MSG
