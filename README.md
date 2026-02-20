# CodeVision MCP Server — AI Code Review Assistant

An AI-powered code review assistant built with the **Model Context Protocol (MCP)**, **OpenAI API**, and **Open WebUI**. Submit code snippets through a chat interface and get structured reviews, security analysis, improvement suggestions, and generated tests.

## Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Open WebUI   │────▶│  OpenAI API   │────▶│  MCPO Proxy   │────▶│  MCP Server  │
│  (Chat UI)    │◀────│  (GPT-4o)     │◀────│  (Bridge)     │◀────│  (Bun.js)    │
│  :3000        │     │  Agent LLM    │     │  :8000        │     │  :8080       │
└──────────────┘     └──────────────┘     └──────────────┘     │              │
                                                                │  ┌──────────┐│
                                                                │  │ OpenAI   ││
                                                                │  │ API      ││
                                                                │  │(Analysis)││
                                                                │  └──────────┘│
                                                                │  ┌──────────┐│
                                                                │  │PostgreSQL││
                                                                │  │(History) ││
                                                                │  └──────────┘│
                                                                └──────────────┘
```

**How it works:**

1. You chat with GPT-4o through Open WebUI
2. When you ask for a code review, GPT-4o calls the appropriate MCP tool
3. The MCP server receives the tool call and sends the code to OpenAI with a specialized prompt
4. The structured analysis is returned to the chat
5. Every review is persisted in PostgreSQL — ask "show my past reviews" anytime

## MCP Tools

| Tool | Description |
|------|-------------|
| `analyze_code_quality` | Scores complexity, readability, maintainability, and naming (1-10) |
| `detect_vulnerabilities` | Scans for OWASP Top 10 vulnerabilities with severity levels and fixes |
| `suggest_improvements` | Concrete refactoring suggestions with before/after code snippets |
| `generate_tests` | Complete unit test suite covering happy path, edge cases, and errors |
| `explain_code` | Plain English explanation at brief, detailed, or beginner level |
| `review_pull_request` | Full PR review with verdict: approve or request changes |
| `list_reviews` | Browse past review history with filtering by tool type |

## Quick Start

### Prerequisites

- Docker (or Podman)
- OpenAI API key

### Setup

```bash
# 1. Clone the repository
git clone <repo-url> && cd mcp-server

# 2. Configure environment
cp .env.example .env
# Edit .env and set your OPENAI_API_KEY

# 3. Start everything
./start.sh
```

### Access

| Service | URL |
|---------|-----|
| Open WebUI | http://localhost:3000 |
| MCP Server Health | http://localhost:8080/health |
| MCPO API Docs | http://localhost:8000/docs |

### Stop

```bash
./stop.sh
```

## Demo Flow

1. Open http://localhost:3000
2. Select **GPT-4o** as the model
3. Try the examples below

---

### Example 1: PR Review (SQL Injection Vulnerability)

**Prompt:**

```
Review this Python code as a pull request:

def login(username, password):
    query = f"SELECT * FROM users WHERE username='{username}' AND password='{password}'"
    result = db.execute(query)
    if result:
        session['user'] = username
        return redirect('/dashboard')
    return 'Login failed', 401
```

**What you'll get:** A full PR review with a **REQUEST CHANGES** verdict, flagging the SQL injection vulnerability, plain-text password comparison, and missing input validation. Includes security findings, quality scores, and suggested fixes.

---

### Example 2: Code Quality Analysis (Node.js API)

**Prompt:**

```
Analyze the code quality of this Express middleware:

const auth = (req, res, next) => {
  let token = req.headers.authorization
  if(token){
    token = token.split(' ')[1]
    var decoded = jwt.verify(token, process.env.SECRET)
    req.user = decoded
    next()
  } else {
    res.status(401).json({error: 'no token'})
  }
}

const getUsers = async (req, res) => {
  try {
    var users = await db.query('SELECT * FROM users')
    var result = []
    for(var i = 0; i < users.length; i++){
      result.push({id: users[i].id, name: users[i].name, email: users[i].email})
    }
    res.json(result)
  } catch(e) {
    console.log(e)
    res.status(500).json({error: 'server error'})
  }
}
```

**What you'll get:** Scores for complexity, readability, maintainability, and naming conventions (1-10), with specific observations about `var` usage, missing error handling in JWT verification, lack of `const`, and opportunities for destructuring.

---

### Example 3: Security Vulnerability Scan (React + API)

**Prompt:**

```
Scan this React component for security vulnerabilities:

function UserProfile({ userId }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetch(`/api/users/${userId}`)
      .then(res => res.json())
      .then(data => setUser(data));
  }, [userId]);

  const updateBio = async (newBio) => {
    await fetch('/api/users/bio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bio: newBio, userId })
    });
  };

  if (!user) return <div>Loading...</div>;

  return (
    <div>
      <h1>{user.name}</h1>
      <div dangerouslySetInnerHTML={{ __html: user.bio }} />
      <input
        defaultValue={user.bio}
        onBlur={(e) => updateBio(e.target.value)}
      />
    </div>
  );
}
```

**What you'll get:** A security report identifying XSS via `dangerouslySetInnerHTML`, missing CSRF protection, no authentication headers on fetch calls, and lack of input sanitization — each with severity level and concrete fix.

---

### Example 4: Test Generation (TypeScript Utility)

**Prompt:**

```
Generate tests for this TypeScript function using vitest:

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

function calculateTotal(
  items: CartItem[],
  discountCode?: string
): { subtotal: number; discount: number; total: number } {
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );

  let discount = 0;
  if (discountCode === 'SAVE10') discount = subtotal * 0.1;
  if (discountCode === 'SAVE20') discount = subtotal * 0.2;
  if (discountCode === 'FLAT50') discount = Math.min(50, subtotal);

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(discount * 100) / 100,
    total: Math.round((subtotal - discount) * 100) / 100,
  };
}
```

**What you'll get:** A complete Vitest test file with happy path tests (single item, multiple items, each discount code), edge cases (empty cart, zero quantity, large numbers, floating point precision), and error cases (invalid discount code, negative prices).

---

### Example 5: Code Explanation (Beginner Level)

**Prompt:**

```
Explain this code to a beginner:

const debounce = (fn, ms) => {
  let id;
  return (...args) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...args), ms);
  };
};
```

**What you'll get:** A beginner-friendly explanation using simple language and analogies (e.g., "like an elevator door waiting for people to stop entering before closing"), breaking down closures, `setTimeout`, and the spread operator step by step.

---

### Example 6: Review History

After running a few analyses, try:

**Prompt:**

```
Show me my past code reviews
```

**What you'll get:** A list of all previous reviews with tool type, language, date, and a preview of each result. You can also filter: "Show only my vulnerability scans" or "List my last 5 reviews".

---

### Follow-up Prompts

After any example, try chaining tools with follow-ups:

- "Now suggest improvements focused on performance"
- "Generate tests for the fixed version"
- "Explain the security issues to a beginner"
- "Do a full PR review including these changes"
- "Show me my past reviews" (after running a few analyses)

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | [Bun](https://bun.sh) |
| Language | TypeScript (strict) |
| Protocol | [Model Context Protocol (MCP)](https://modelcontextprotocol.io) |
| LLM | OpenAI API (GPT-4o) |
| Web UI | [Open WebUI](https://openwebui.com) |
| MCP Bridge | [MCPO](https://github.com/open-webui/mcpo) |
| Database | PostgreSQL 17 |
| DB Client | [postgres](https://github.com/porsager/postgres) (raw SQL) |
| Validation | Zod |
| Linting | Biome |
| Orchestration | Docker Compose |

## Project Structure

```
mcp-server/
├── docker-compose.yml          # 4 services: postgres, mcp-server, mcpo, open-webui
├── .env.example                # Environment template
├── start.sh                    # One-command startup
├── stop.sh                     # Graceful shutdown
├── mcp-connection.json         # Open WebUI tool server config
├── db/
│   └── init.sql                # PostgreSQL schema (reviews table)
└── mcp-server/                 # Bun.js MCP server
    ├── Dockerfile
    ├── package.json
    ├── tsconfig.json
    ├── biome.json
    └── src/
        ├── index.ts            # HTTP server + MCP session management
        ├── env.ts              # Zod environment validation
        ├── types.ts            # TypeScript interfaces
        ├── tools/
        │   ├── index.ts        # Tool registry
        │   ├── analyze-code-quality.ts
        │   ├── detect-vulnerabilities.ts
        │   ├── suggest-improvements.ts
        │   ├── generate-tests.ts
        │   ├── explain-code.ts
        │   ├── review-pull-request.ts
        │   └── list-reviews.ts # Browse past review history
        └── services/
            ├── openai.ts       # OpenAI API client + specialized prompts
            └── database.ts     # PostgreSQL client + review CRUD
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENAI_API_KEY` | — | Your OpenAI API key (required) |
| `OPENAI_MODEL` | `gpt-4o` | OpenAI model for code analysis |
| `OPENAI_MAX_TOKENS` | `4096` | Maximum tokens per response |
| `OPENAI_TEMPERATURE` | `0.3` | Response creativity (0-2) |
| `MCP_SERVER_PORT` | `8080` | MCP server port |
| `DATABASE_URL` | (auto in Docker) | PostgreSQL connection string |
| `WEBUI_PORT` | `3000` | Open WebUI port |

## Future: CodeVision Integration

This MCP server is designed as a modular component for the upcoming **CodeVision** platform — a comprehensive AI-powered code intelligence suite. The tools and architecture here will serve as the foundation for deeper code analysis, repository-wide reviews, and CI/CD integration.

## License

MIT
