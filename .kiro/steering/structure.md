# Structure

```
environment/          Root git repo
├── .gitignore        Ignores node_modules and its cache
├── .kiro/steering/   Steering rules for the AI assistant
└── Kiro/             Nested git repo (has its own .git)
    └── README.md     Title only
```

## Notes
- `Kiro/` has its own `.git`. Run git commands from the correct directory, since root and nested repos are separate.
- No source, test, or docs folders exist yet. When adding them, keep a flat, conventional layout for the chosen stack and update this file.
- Spec files, if created, live in `.kiro/specs/{feature-name}/`, with kebab-case feature names.
