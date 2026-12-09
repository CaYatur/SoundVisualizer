#!/bin/bash
#
# SoundVisualizer — CaYaDev Ses Görselleştirici
# Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
# https://github.com/CaYatur/SoundVisualizer
# SPDX-License-Identifier: MIT
#
# Gerçek bir Mac'te tek satırlık sınama (#1283, #1286, #1288):
#
#   curl -fsSL https://raw.githubusercontent.com/CaYatur/SoundVisualizer/main/scripts/mac-check.sh | bash
#
# Yaptığı: Xcode Command Line Tools'u denetler (yoksa kurulum penceresini
# açar), Node 22 yoksa yalnız bu sınama için ~/.sv-check/node altına indirir
# (sudo istemez, sistemde bir şey değiştirmez), depoyu ~/SoundVisualizer-check
# klasörüne indirir ya da günceller, bağımlılıkları kurar ve
# scripts/mac-check.js'i çalıştırır. Rapor masaüstüne yazılır ve panoya
# kopyalanır. Yeniden çalıştırmak güvenli: kaldığı yerden sürer.
#
# Ortam değişkenleri: SV_CHECK_DIR (klasör), SV_CHECK_REF (dal, varsayılan main).
# Betiğe verilen argümanlar mac-check.js'e geçer (ör. --skip-tests).

set -euo pipefail

DIR="${SV_CHECK_DIR:-$HOME/SoundVisualizer-check}"
REF="${SV_CHECK_REF:-main}"
REPO="https://github.com/CaYatur/SoundVisualizer.git"
NODE_HOME="$HOME/.sv-check/node"

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }

if [ "$(uname)" != "Darwin" ]; then
  echo "Bu betik yalnız macOS içindir."
  exit 1
fi

say "1/4 Xcode Command Line Tools"
if ! xcode-select -p >/dev/null 2>&1 || ! xcrun --find swiftc >/dev/null 2>&1; then
  echo "Xcode Command Line Tools gerekli (git ve Swift derleyicisi)."
  echo "Açılan pencerede Yükle'ye basın. Kurulum bitince aynı satırı yeniden çalıştırın."
  xcode-select --install >/dev/null 2>&1 || true
  exit 1
fi
echo "tamam: $(xcrun swiftc --version 2>&1 | head -1)"

say "2/4 Node.js 22 ya da yenisi"
node_ok() {
  command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 22 ]
}
if ! node_ok && [ -x "$NODE_HOME/bin/node" ]; then export PATH="$NODE_HOME/bin:$PATH"; fi
if ! node_ok; then
  case "$(uname -m)" in
    arm64) NARCH=arm64 ;;
    *) NARCH=x64 ;;
  esac
  BASE="https://nodejs.org/dist/latest-v22.x"
  SUMS="$(curl -fsSL "$BASE/SHASUMS256.txt")"
  FILE="$(printf '%s\n' "$SUMS" | awk -v a="darwin-$NARCH.tar.gz" '$2 ~ a"$" {print $2; exit}')"
  WANT="$(printf '%s\n' "$SUMS" | awk -v f="$FILE" '$2 == f {print $1; exit}')"
  if [ -z "$FILE" ] || [ -z "$WANT" ]; then echo "Node indirme listesi okunamadı."; exit 1; fi
  echo "Node bu sınama için indiriliyor: $FILE (yalnız $NODE_HOME altına)"
  TMP="$(mktemp -d)"
  curl -fL --progress-bar -o "$TMP/$FILE" "$BASE/$FILE"
  GOT="$(shasum -a 256 "$TMP/$FILE" | awk '{print $1}')"
  if [ "$GOT" != "$WANT" ]; then echo "Node dosyasının SHA-256 değeri tutmuyor, durduruldu."; rm -rf "$TMP"; exit 1; fi
  rm -rf "$NODE_HOME"; mkdir -p "$NODE_HOME"
  tar -xzf "$TMP/$FILE" -C "$NODE_HOME" --strip-components 1
  rm -rf "$TMP"
  export PATH="$NODE_HOME/bin:$PATH"
fi
echo "tamam: node $(node -v)"

say "3/4 SoundVisualizer ($REF) → $DIR"
if [ -d "$DIR/.git" ]; then
  git -C "$DIR" fetch --depth 1 origin "$REF"
  git -C "$DIR" checkout -q --force FETCH_HEAD
else
  git clone --depth 1 --branch "$REF" "$REPO" "$DIR"
fi
cd "$DIR"
echo "commit: $(git rev-parse --short HEAD)"
STAMP="node_modules/.sv-check-lock"
if [ ! -f "$STAMP" ] || ! cmp -s package-lock.json "$STAMP"; then
  for i in 1 2 3; do
    if npm ci --no-audit --no-fund; then cp package-lock.json "$STAMP"; break; fi
    if [ "$i" = 3 ]; then echo "npm ci başarısız oldu."; exit 1; fi
    echo "npm ci başarısız (deneme $i/3), 20 sn sonra yeniden"; sleep 20
  done
else
  echo "bağımlılıklar güncel"
fi

say "4/4 Sınamalar"
# macOS'un bash 3.2'si set -u altında boş "$@"'i tanımsız sayıyor
exec node scripts/mac-check.js ${@+"$@"}
