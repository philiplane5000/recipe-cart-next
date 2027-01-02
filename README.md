# Recipe Cart

A modern web application that simplifies meal planning by allowing users to curate recipes, dynamically generate shopping lists from their weekly meal selections, and more.

## Quick Start

### Prerequisites

- Node.js 22.24+ (the version in `.nvmrc` is what the project is developed on)
- Package manager (npm, yarn, or pnpm)
- MongoDB Atlas account (for data storage)

### Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd recipe-cart

# Install dependencies
npm install
```

### Production Build

Build the application for production:

```bash
npm run build
```

### Environment Configuration

```bash
cp .env.local.example .env.local
# Edit .env.local with your MongoDB connection string and credentials
```

### Sample Recipes

Sign in to the app once, then run `npm run seed`. It **replaces every recipe** with 11 samples that belong to you, and only runs against a database on your own machine.

If your local recipes were saved before recipes had owners, `npm run dev` warns that they would fail the schema, and new recipes can't be saved. Replace them once:

```bash
npm run db:validator -- --force # install the new rules anyway
npm run seed
npm run db:validator            # should say that 0 would fail
```

## AI-Assisted Development

We encourage using [OpenSpec](https://github.com/Fission-AI/OpenSpec) when you build features with an AI coding agent. You agree on what to build before any code is written, and the specs stay in [`openspec/`](openspec/) as a record of how the app should behave.

Set it up once per machine:

```bash
npm install -g @fission-ai/openspec
openspec init --scope global --tools claude # or cursor, codex, etc.
```

Then, in your agent:

1. `/openspec-propose "your idea"` drafts a proposal, specs, and tasks for you to review.
2. `/openspec-apply-change` implements the tasks.
3. `/openspec-archive-change` updates the main specs and archives the change.

Not sure which one you need? Type `/openspec` and say what you want. Small fixes don't need a proposal.

## Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) - React framework with TypeScript
- **CSS Framework**: [Tailwind CSS](https://tailwindcss.com/) - Utility-first styling
- **Component Library**: [React Aria](https://react-aria.adobe.com/) - Accessible Component Library
- **Database**: [MongoDB Atlas](https://www.mongodb.com/atlas) - Cloud-native document database
- **Language**: TypeScript for type safety and better DX

## Features

### Core Functionality

- **Recipe Management**: Create, edit, and organize your personal recipe collection
- **Recipe Import**: Import recipes from popular cooking websites with automatic parsing
- **Weekly Meal Planning**: Select recipes for the week using an intuitive calendar interface
- **Smart Shopping Lists**: Automatically generate consolidated grocery lists from selected recipes
- **Ingredient Intelligence**: Smart consolidation of duplicate ingredients (e.g., "2 eggs + 3 eggs = 5 eggs")

### User Experience

- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- **Dark/Light Mode**: User-preferred theme support
- **Search & Filter**: Quickly find recipes by ingredients, cuisine, cooking time, or dietary restrictions
- **Recipe Collections**: Organize recipes into custom collections (e.g., "Quick Weeknight", "Sunday Dinners")

## Documentation

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Tailwind Variants](https://www.tailwind-variants.org/) - a first-class variant API to compliment Tailwind
- [React Aria](https://react-aria.adobe.com/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [MongoDB Atlas Documentation](https://www.mongodb.com/docs/atlas/)

## Data Models

### Core Types (TypeScript)

> Fields are ordered required-first then optional, with each group sorted alphabetically.

```typescript
interface Ingredient {
  name: string;
  quantity: number;
  unit: string;
  notes?: string;
}

interface NutritionInfo {
  calories: number;
  carbohydrates: number;
  fat: number;
  protein: number;
  saturatedFat: number;
  sodium: number;
  sugar: number;
}

interface Recipe {
  description: string;
  ingredients: Ingredient[];
  name: string;
  schemaVersion: number;
  servings: number;
  steps: string[];
  contributorId: ObjectId; // the recipe's owner
  imageKey?: string;
  nutrition?: NutritionInfo;
  preparationTimes?: {
    cook: number; // in minutes
    prep: number; // in minutes
    total: number; // in minutes
  };
  tags?: string[];
}
```

## API Routes

### Recipe Management

```
GET    /api/recipes              # Get public recipes, plus your own
POST   /api/recipes              # Create a recipe (signed in)
GET    /api/recipes/:id          # Get a public recipe, or your own
PUT    /api/recipes/:id          # Update recipe (planned)
DELETE /api/recipes/:id          # Delete your own recipe
POST   /api/recipes/import       # Import recipe from URL (planned)
```

## Development Roadmap

### Phase 1: MVP (Current)

- [ ] Basic recipe CRUD operations
- [ ] Manual recipe creation and editing
- [ ] Simple meal planning calendar
- [ ] Basic shopping list generation
- [ ] Responsive web interface

### Phase 2: Enhanced Features

- [ ] Recipe import from major cooking websites
- [ ] Advanced search and filtering
- [ ] Recipe collections and tagging
- [ ] Improved shopping list categorization
- [ ] User accounts and authentication (signing in works in development, see [docs/authentication.md](docs/authentication.md))

### Phase 3: Smart Features

- [ ] AI-powered recipe recommendations
- [ ] Nutrition analysis and tracking
- [ ] Pantry management integration
- [ ] Social features (sharing, reviews)

### Phase 4: Integrations

- [ ] Grocery delivery service APIs
- [ ] Smart kitchen device integration
- [ ] Third-party fitness app sync
