# DukaanDost AI 

### Your Shop's Intelligent AI Agent

**Aapki Dukaan, Ab AI Ke Saath.**

DukaanDost AI is a Hindi-first AI business assistant designed to help small Indian shopkeepers manage their daily business through natural Hindi and Hinglish conversations.

Instead of navigating complicated forms and manually calculating business figures, shopkeepers can simply talk to their AI assistant to record sales, manage inventory, track expenses and understand business performance.

---

## 💡 Problem

Millions of small Indian retailers still manage their businesses using notebooks, memory and manual calculations.

Common challenges include:

- Difficulty maintaining daily sales records.
- Limited visibility into actual business profit.
- Manual inventory tracking.
- Unexpected stock shortages.
- Complicated digital business management tools.

DukaanDost aims to make business management simpler and more accessible through AI.

## 🚀 Our Solution

DukaanDost AI converts everyday shopkeeper conversations into structured and verified business operations.

**Example:**

A shopkeeper says:

> "Aaj 5 Surf aur 3 sabun bike."

DukaanDost AI:

1. Understands the Hindi/Hinglish command.
2. Identifies products from the shop's inventory.
3. Retrieves their saved selling prices.
4. Validates available stock.
5. Calculates the transaction.
6. Asks the shopkeeper for confirmation.
7. Updates sales and inventory after approval.

If product details are ambiguous, the assistant asks for clarification instead of guessing.

## ✨ Key Features

### 1. Hindi Voice-First AI Assistant

- Natural Hindi and Hinglish interaction.
- Voice input and text fallback.
- AI-powered command understanding.
- Conversational business assistance.

### 2. Smart Inventory Management

- Add and manage products.
- Track stock quantities.
- Monitor low-stock products.
- Maintain stock movement history.

### 3. Sales Management

- Record sales using natural language.
- Support multiple products in one transaction.
- Maintain sales history.
- Update inventory after confirmation.

### 4. Expense Management

- Record daily business expenses.
- Categorize expenses.
- View expense history.

### 5. Business Analytics

- Daily and weekly sales.
- Revenue and gross profit.
- Operating expenses.
- Net operating profit.
- Product performance and stock insights.

### 6. AI Business Advisor

- Ask questions about business performance.
- Identify products that need restocking.
- Receive understandable business insights.

## 🧠 AI Architecture

DukaanDost uses an AI agent workflow:

**Understand → Select Tools → Validate → Request Approval → Execute → Analyze**

The AI assistant uses registered tools to interact with business data.

Planned tools include:

- `get_inventory`
- `get_sales_summary`
- `draft_sale`
- `draft_expense`
- `suggest_reorder`
- `calculate_profit`

Financial calculations and inventory validation are handled by deterministic application logic, not AI-generated arithmetic.

No sale or expense is committed without appropriate user approval.

## 🛠️ Technology Stack

| Technology          | Purpose                       |
| ------------------- | ----------------------------- |
| React + Vite        | Frontend                      |
| Tailwind CSS        | UI styling                    |
| Node.js + Express   | Backend                       |
| Google Gemini API   | AI reasoning and tool calling |
| Web Speech API      | Voice-to-text                 |
| SpeechSynthesis API | Text-to-speech                |
| Supabase PostgreSQL | Database                      |
| Recharts            | Analytics and charts          |
| GitHub              | Version control               |

##  Project Architecture

```text
dukaandost-ai/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── services/
│   │   └── utils/
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── agent/
│   │   ├── services/
│   │   ├── routes/
│   │   └── validators/
│   └── package.json
│
├── supabase/
│   └── migrations/
│
├── .gitignore
├── README.md
└── .env.example
```


## 🔗 Project Links

- **GitHub:** (https://github.com/sudhanshurajbarnwal/DukaanDost-AI)
- **Live Demo:** To be added
- **Demo Video:** To be added

## 👨‍💻 Mission

Our mission is to make AI-powered business management accessible to small shopkeepers across India.

**DukaanDost AI — Talk to Your Shop. Manage It Intelligently.**
