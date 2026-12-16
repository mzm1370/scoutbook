# Graph Report - ui  (2026-12-16)

## Corpus Check
- 25 files · ~5,558 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 1 file(s) not represented in the graph (top: .css 1)

## Summary
- 231 nodes · 303 edges · 14 communities (8 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2b7c30be`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- sidebar.tsx
- cn
- package.json
- sheet.tsx
- components.json
- dependencies
- compilerOptions
- devDependencies
- alert.tsx

## God Nodes (most connected - your core abstractions)
1. `cn` - 20 edges
2. `react` - 19 edges
3. `radix-ui` - 12 edges
4. `compilerOptions` - 7 edges
5. `tailwind` - 6 edges
6. `aliases` - 6 edges
7. `class-variance-authority` - 6 edges
8. `lucide-react` - 6 edges
9. `exports` - 5 edges
10. `Button()` - 5 edges

## Surprising Connections (you probably didn't know these)
- `SidebarProvider()` --calls--> `useIsMobile()`  [EXTRACTED]
  src/components/ui/sidebar.tsx → src/hooks/use-mobile.ts

## Import Cycles
- None detected.

## Communities (14 total, 1 thin omitted)

### Community 0 - "sidebar.tsx"
Cohesion: 0.07
Nodes (15): Input(), Sidebar(), SidebarContext, SidebarContextProps, SidebarMenuButton(), sidebarMenuButtonVariants, SidebarProvider(), SidebarRail() (+7 more)

### Community 1 - "cn"
Cohesion: 0.09
Nodes (10): class-variance-authority, cn, radix-ui, react, Badge(), badgeVariants, Field(), fieldVariants (+2 more)

### Community 2 - "package.json"
Cohesion: 0.06
Nodes (29): exports, ./components/*, ./globals.css, ./hooks/*, ./lib/*, imports, #components/*, #hooks/* (+21 more)

### Community 3 - "sheet.tsx"
Cohesion: 0.09
Nodes (7): Button(), buttonVariants, Sheet(), SheetContent(), SheetDescription(), SheetHeader(), SheetTitle()

### Community 4 - "components.json"
Cohesion: 0.11
Nodes (17): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+9 more)

### Community 6 - "dependencies"
Cohesion: 0.17
Nodes (12): dependencies, class-variance-authority, cn, @fontsource-variable/geist, lucide-react, next-themes, radix-ui, react (+4 more)

### Community 7 - "compilerOptions"
Cohesion: 0.17
Nodes (11): @repo/typescript-config/react-library.json, compilerOptions, jsx, module, moduleResolution, outDir, skipLibCheck, strictNullChecks (+3 more)

### Community 11 - "devDependencies"
Cohesion: 0.29
Nodes (7): devDependencies, eslint, @repo/eslint-config, @repo/typescript-config, @types/react, @types/react-dom, typescript

## Knowledge Gaps
- **68 isolated node(s):** `$schema`, `style`, `rsc`, `tsx`, `config` (+63 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 166 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn` connect `cn` to `sidebar.tsx`, `package.json`, `sheet.tsx`, `dropdown-menu.tsx`, `select.tsx`, `table.tsx`, `card.tsx`, `alert.tsx`?**
  _High betweenness centrality (0.208) - this node is a cross-community bridge._
- **Why does `react` connect `cn` to `sidebar.tsx`, `package.json`, `sheet.tsx`, `dropdown-menu.tsx`, `select.tsx`, `table.tsx`, `card.tsx`, `alert.tsx`?**
  _High betweenness centrality (0.201) - this node is a cross-community bridge._
- **Why does `radix-ui` connect `cn` to `sidebar.tsx`, `package.json`, `sheet.tsx`, `dropdown-menu.tsx`, `select.tsx`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **What connects `$schema`, `style`, `rsc` to the rest of the system?**
  _68 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `sidebar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06747638326585695 - nodes in this community are weakly interconnected._
- **Should `cn` be split into smaller, more focused modules?**
  _Cohesion score 0.08901515151515152 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._