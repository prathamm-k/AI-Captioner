#!/usr/bin/env bash

set -euo pipefail

# Colors for readability
GREEN="\033[0;32m"
YELLOW="\033[0;33m"
RED="\033[0;31m"
NC="\033[0m"

echo -e "${YELLOW}Starting AI-Captioner environment setup...${NC}"

# Ensure sudo is available early
if ! command -v sudo >/dev/null 2>&1; then
  echo -e "${RED}sudo is required but not found. Please install/configure sudo.${NC}"
  exit 1
fi

# -----------------------------
# 1) Install llama.cpp
# -----------------------------
echo -e "${YELLOW}[1/6] Installing build dependencies for llama.cpp...${NC}"
export DEBIAN_FRONTEND=noninteractive
sudo apt update -y
sudo apt install -y build-essential cmake git libcurl4-openssl-dev ca-certificates wget

LLAMA_DIR="$HOME/llama.cpp"
if [ ! -d "$LLAMA_DIR" ]; then
  echo -e "${YELLOW}Cloning llama.cpp into $LLAMA_DIR...${NC}"
  git clone https://github.com/ggml-org/llama.cpp "$LLAMA_DIR"
else
  echo -e "${YELLOW}llama.cpp already exists at $LLAMA_DIR. Pulling latest...${NC}"
  git -C "$LLAMA_DIR" pull --ff-only || true
fi

echo -e "${YELLOW}Building llama.cpp...${NC}"
cmake -S "$LLAMA_DIR" -B "$LLAMA_DIR/build"
cmake --build "$LLAMA_DIR/build" --config Release -j"$(nproc)"

# Ensure PATH entry exists in ~/.bashrc
LLAMA_BIN="$LLAMA_DIR/build/bin"
PATH_LINE="export PATH=\"$LLAMA_BIN:\$PATH\""
if ! grep -Fq "$LLAMA_BIN" "$HOME/.bashrc" 2>/dev/null; then
  echo -e "${YELLOW}Adding llama.cpp bin to PATH in ~/.bashrc...${NC}"
  echo "" >> "$HOME/.bashrc"
  echo "# Added by AI-Captioner setup: llama.cpp binaries" >> "$HOME/.bashrc"
  echo "$PATH_LINE" >> "$HOME/.bashrc"
fi

# Refresh current shell environment if possible
if [ -f "$HOME/.bashrc" ]; then
  # shellcheck source=/dev/null
  source "$HOME/.bashrc"
fi

echo -e "${YELLOW}Verifying llama.cpp installation (llama-server -h)...${NC}"
if ! command -v llama-server >/dev/null 2>&1; then
  echo -e "${RED}llama-server not found in PATH. Current PATH: $PATH${NC}"
  echo -e "${RED}Please open a new terminal or run: source ~/.bashrc, then re-run this script.${NC}"
  exit 1
fi
if ! llama-server -h >/dev/null 2>&1; then
  echo -e "${RED}llama-server exists but failed to run. Please check the build logs above.${NC}"
  exit 1
fi
echo -e "${GREEN}llama.cpp is installed and working.${NC}"

# -----------------------------
# 2) Clone AI-Captioner repo
# -----------------------------
echo -e "${YELLOW}[2/6] Cloning AI-Captioner repository...${NC}"
REPO_URL="https://github.com/prathamm-k/AI-Captioner"
# Clone into the current working directory
REPO_DIR="$(pwd -P)/AI-Captioner"
if [ ! -d "$REPO_DIR/.git" ]; then
  git clone "$REPO_URL" "$REPO_DIR"
else
  echo -e "${YELLOW}Repository already exists at $REPO_DIR. Pulling latest...${NC}"
  git -C "$REPO_DIR" pull --ff-only || true
fi

# -----------------------------
# 3) Backend setup (venv + requirements)
# -----------------------------
echo -e "${YELLOW}[3/6] Setting up backend virtual environment...${NC}"
BACKEND_DIR="$REPO_DIR/backend"
python3_bin="$(command -v python3 || true)"
if [ -z "$python3_bin" ]; then
  echo -e "${YELLOW}python3 not found. Installing...${NC}"
  sudo apt install -y python3 python3-venv python3-pip
  python3_bin="$(command -v python3)"
fi

cd "$BACKEND_DIR"
VENV_DIR="$BACKEND_DIR/venv3.11"
"$python3_bin" -m venv "$VENV_DIR"
# shellcheck disable=SC1090
source "$VENV_DIR/bin/activate"
python -m pip install --upgrade pip
if [ -f requirements.txt ]; then
  pip install -r requirements.txt
else
  echo -e "${YELLOW}No requirements.txt found in backend. Skipping dependency install.${NC}"
fi
deactivate

# -----------------------------
# 4) Frontend setup (Vite)
# -----------------------------
echo -e "${YELLOW}[4/6] Installing frontend dependencies...${NC}"
FRONTEND_DIR="$REPO_DIR/frontend"
cd "$FRONTEND_DIR"
if ! command -v npm >/dev/null 2>&1; then
  echo -e "${YELLOW}npm not found. Installing Node.js and npm...${NC}"
  sudo apt install -y nodejs npm
fi
# Prefer reproducible install when lockfile exists
if [ -f package-lock.json ]; then
  npm ci || npm install
else
  npm install
fi

# -----------------------------
# 5) Models download
# -----------------------------
echo -e "${YELLOW}[5/6] Downloading models (this may take a while)...${NC}"
MODELS_DIR="$REPO_DIR/models"
mkdir -p "$MODELS_DIR"
cd "$MODELS_DIR"

# Use huggingface.co (correct host) and ensure redirect follows
MODEL1_URL="https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/resolve/main/mmproj-SmolVLM-500M-Instruct-Q8_0.gguf"
MODEL2_URL="https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/resolve/main/SmolVLM-500M-Instruct-Q8_0.gguf"

download_if_missing() {
  local url="$1"
  local file_name
  file_name="$(basename "$url")"
  if [ -f "$file_name" ]; then
    echo -e "${YELLOW}$file_name already exists, skipping download.${NC}"
  else
    echo -e "${YELLOW}Downloading $file_name...${NC}"
    wget -q --show-progress --progress=bar:force:noscroll -L "$url"
  fi
}

download_if_missing "$MODEL1_URL"
download_if_missing "$MODEL2_URL"

# -----------------------------
# 6) Final instructions
# -----------------------------
echo -e "${GREEN}[6/6] Setup complete.${NC}\n"

cat <<EOF
============================================
How to run AI-Captioner (open three terminals)
Repo directory: $REPO_DIR
============================================

Terminal 1 (llama.cpp server):
  cd "$REPO_DIR"
  llama-server -m ./models/SmolVLM-500M-Instruct-Q8_0.gguf \\
    --mmproj ./models/mmproj-SmolVLM-500M-Instruct-Q8_0.gguf --port 8000

Terminal 2 (backend FastAPI):
  cd "$REPO_DIR/backend"
  source venv3.11/bin/activate
  uvicorn main:app --host 0.0.0.0 --port 8080

Terminal 3 (frontend dev server):
  cd "$REPO_DIR/frontend"
  npm run dev

Notes:
- If 'llama-server' is not found, run: source ~/.bashrc (or open a new terminal).
- Ensure ports 8000 and 8080 are free.
- If npm is old, consider: sudo npm install -g npm@latest
EOF

echo -e "\n${GREEN}All done!${NC}"


