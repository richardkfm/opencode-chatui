# OpenCode ChatUI

A modern, open-source web interface for [OpenCode](https://opencode.ai) - the open-source AI coding assistant. Built with TanStack Start and React.

![License](https://img.shields.io/badge/license-MIT-blue.svg)

## Overview

OpenCode ChatUI provides a beautiful, feature-rich web interface to interact with your locally running OpenCode server. It offers rich rendering of AI responses including tool calls, file diffs, search results, and more.

![OpenCode ChatUI Demo](opencode-chatui.gif)

## Features

### Core Features
- **Multi-model Support** - Select from any model configured in your OpenCode server
- **Session Management** - Create, switch, and delete chat sessions
- **Real-time Updates** - Server-Sent Events (SSE) for live response streaming
- **Model Persistence** - Selected model is remembered across page refreshes

### Rich Tool Call Rendering
Toggle visibility of tool calls to see exactly what the AI is doing:

| Tool | Visualization |
|------|--------------|
| **Edit** | GitHub-style unified diff with additions/deletions highlighting |
| **Write** | New file content with line numbers and green highlighting |
| **Read** | File content viewer with line numbers |
| **Grep/Search** | Results grouped by file with pattern highlighting |
| **TodoWrite** | Task list with progress bar and status badges |
| **Bash** | Command input/output display |

### UI Features
- Expandable tool call views with "More/Less" toggle
- Full-screen modal for detailed viewing
- Copy content buttons
- Token usage and cost tracking
- Export session as JSON

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ or [Bun](https://bun.sh/)
- [OpenCode Server](https://opencode.ai/docs/server/) running locally (default: `http://localhost:4096`)

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/redentordev/opencode-chatui.git
cd opencode-chatui
```

### 2. Install dependencies

```bash
# Using npm
npm install

# Using bun
bun install
```

### 3. Start OpenCode Server

Make sure you have OpenCode server running. See [OpenCode Server Documentation](https://opencode.ai/docs/server/) for setup instructions.

```bash
# Default runs on port 4096
opencode server
```

### 4. Start the development server

```bash
# Using npm
npm run dev

# Using bun
bun run dev
```

The app will be available at `http://localhost:3000`

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENCODE_URL` | `http://localhost:4096` | Default OpenCode server URL (server-side) |

Create a `.env` file in the project root:

```env
OPENCODE_URL=http://localhost:4096
```

### Runtime Configuration

You can also change the OpenCode server URL at runtime through the **Settings** page:

1. Click the Settings icon in the header
2. In the "Server Connection" section, enter your OpenCode server URL
3. Click "Test" to verify the connection
4. Click "Save & Connect" to apply

The runtime URL is stored in localStorage and takes precedence over the environment variable.

## Tech Stack

- **Framework**: [TanStack Start](https://tanstack.com/start) (React meta-framework)
- **Routing**: [TanStack Router](https://tanstack.com/router)
- **Data Fetching**: [TanStack Query](https://tanstack.com/query) + [tRPC](https://trpc.io/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) v4
- **Icons**: [Lucide React](https://lucide.dev/)
- **Markdown**: [Streamdown](https://github.com/vercel/streamdown)
- **Diff**: [diff](https://github.com/kpdecker/jsdiff)

## Project Structure

```
src/
├── components/
│   ├── chat/                  # Chat-specific components
│   │   ├── ChatLayouts.tsx    # Main chat layout components
│   │   ├── ConnectionStatus.tsx # SSE connection indicator
│   │   ├── MessageDisplay.tsx # Message rendering with markdown
│   │   ├── ModelSelector.tsx  # Model dropdown with search
│   │   ├── SessionList.tsx    # Sidebar session tree
│   │   └── ShareUrlModal.tsx  # Session sharing modal
│   ├── DiffViewer.tsx         # GitHub-style diff viewer
│   ├── DirectoryTree.tsx      # File tree visualization
│   ├── FileViewer.tsx         # Read/Write file content viewer
│   ├── GrepResults.tsx        # Search results viewer
│   ├── Header.tsx             # App header component
│   ├── PermissionModal.tsx    # Tool permission approval
│   ├── SessionTodoPanel.tsx   # Task list side panel
│   ├── StatusBar.tsx          # Bottom status bar with context usage
│   ├── StreamdownConfig.tsx   # Markdown renderer config
│   ├── TodoList.tsx           # Todo item rendering
│   ├── ToolCall.tsx           # Tool call wrapper component
│   └── TreeView.tsx           # Reusable tree component
├── hooks/
│   └── useOpencode.ts         # Main OpenCode hook with SSE
├── integrations/
│   ├── tanstack-query/        # TanStack Query setup
│   └── trpc/                  # tRPC setup and router
├── lib/
│   ├── opencode.server.ts     # Server-side OpenCode client
│   └── utils.ts               # Utility functions
├── routes/
│   ├── __root.tsx             # Root layout
│   ├── api.trpc.$.tsx         # tRPC API handler
│   ├── index.tsx              # Main chat page
│   └── settings.tsx           # Settings & provider auth
└── types/
    └── opencode.ts            # TypeScript types
```

## Building for Production

```bash
# Build the application
npm run build

# Preview the production build
npm run serve
```

## Deployment

### Node.js

This project builds to a standalone Node.js server (via [Nitro](https://nitro.build/)), so it can run on any VPS or bare-metal server alongside your OpenCode server.

```bash
npm run build
npm run start   # node .output/server/index.mjs, listens on port 3000 by default
```

Set `PORT`/`HOST` to change the bind address, and keep the process alive with a process manager such as [pm2](https://pmgr.keymetrics.io/) or a systemd unit:

```bash
pm2 start .output/server/index.mjs --name opencode-chatui
```

Put a reverse proxy (nginx, Caddy) in front for TLS and your domain, proxying to the port the app listens on.

### Docker

A multi-stage `Dockerfile` is included. It builds the app and ships only the standalone server output on a clean Node image (no `node_modules` at runtime).

```bash
# Build the image
docker build -t opencode-chatui .

# Run it (point OPENCODE_URL at your OpenCode server)
docker run -p 3000:3000 -e OPENCODE_URL=http://host.docker.internal:4096 opencode-chatui
```

The app listens on port `3000` inside the container (override with `-e PORT=...`).

**Reaching OpenCode on the host:** when OpenCode runs on the Docker host, the container can't use `localhost` to reach it. On Linux, add a host-gateway mapping:

```bash
docker run -p 3000:3000 \
  --add-host host.docker.internal:host-gateway \
  -e OPENCODE_URL=http://host.docker.internal:4096 \
  opencode-chatui
```

(On Docker Desktop, `host.docker.internal` resolves automatically. Alternatively, run with `--network host` and use `http://localhost:4096`.)

#### Docker Compose

A `docker-compose.yml` is included with the host-gateway mapping already configured:

```bash
docker compose up -d --build
```

Edit `OPENCODE_URL` in `docker-compose.yml` if your OpenCode server lives elsewhere.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is open source and available under the [MIT License](LICENSE).

## Acknowledgments

- [OpenCode](https://opencode.ai) - The open-source AI coding assistant
- [TanStack](https://tanstack.com) - For the amazing React tools
- [Vercel](https://vercel.com) - For the Streamdown markdown library

Special thanks to the **OpenCode team** for building such an amazing open-source AI coding assistant! Your work has made projects like this possible.

## Links

- [OpenCode Documentation](https://opencode.ai/docs/)
- [OpenCode Server](https://opencode.ai/docs/server/)
- [OpenCode SDK](https://opencode.ai/docs/sdk/)
- [TanStack Start](https://tanstack.com/start)

---

<p align="center">
  vibe coded with ❤️ by <a href="https://github.com/redentordev">@redentordev</a>
</p>
