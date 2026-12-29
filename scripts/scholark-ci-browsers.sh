#!/usr/bin/env bash
set -euo pipefail
npm install --no-save --no-audit --no-fund playwright@1.55.0
# GitHub's Ubuntu runners occasionally expose transiently broken
# Microsoft and Azure APT mirrors. Playwright/WebKit does not need the
# Microsoft source, and the official Ubuntu archive is equivalent for
# the runner packages we install here. Keep this test infrastructure
# failure from blocking SCHOLARK release validation.
mapfile -t SCHOLARK_MS_SOURCES < <(grep -rl "packages.microsoft.com" /etc/apt/sources.list.d 2>/dev/null || true)
restore_ms_sources() {
  for src in "${SCHOLARK_MS_SOURCES[@]}"; do
    [ -f "${src}.scholark-disabled" ] && sudo mv "${src}.scholark-disabled" "${src}" || true
  done
}
trap restore_ms_sources EXIT
for src in "${SCHOLARK_MS_SOURCES[@]}"; do sudo mv "${src}" "${src}.scholark-disabled"; done
if [ -f /etc/apt/apt-mirrors.txt ]; then
  sudo sed -i 's#http://azure.archive.ubuntu.com/ubuntu#https://archive.ubuntu.com/ubuntu#g' /etc/apt/apt-mirrors.txt
fi
printf 'Acquire::Retries "3";\nAcquire::http::Timeout "20";\nAcquire::https::Timeout "20";\n' | sudo tee /etc/apt/apt.conf.d/99scholark-network >/dev/null
timeout 600s npx playwright install-deps "$@"
restore_ms_sources
trap - EXIT
timeout 480s npx playwright install "$@"
