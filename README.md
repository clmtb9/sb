# 🧠 Second Brain — PWA

> Capturez, organisez, reliez et exploitez vos informations personnelles.

## Stack

| Couche | Technologie |
|--------|-------------|
| Frontend | React 18 + TypeScript |
| State | Zustand |
| Backend | Firebase (Firestore + Auth + Storage) |
| PWA | Service Worker + IndexedDB persistence |
| Routing | React Router v6 |

---

## Structure du projet

```
second-brain/
├── public/
│   ├── manifest.json          # PWA manifest
│   └── service-worker.js      # Offline support
│
├── src/
│   ├── types/index.ts         # Modèle Item + tous les types
│   ├── lib/
│   │   ├── firebase.ts        # Init Firebase + persistence
│   │   └── items.ts           # CRUD Firestore + filtres + backlinks
│   ├── store/index.ts         # Zustand global store
│   ├── hooks/
│   │   ├── useAuth.tsx        # Auth context + Google login
│   │   └── useItems.ts        # Hook items avec toast
│   ├── components/
│   │   ├── layout/            # Layout, Sidebar, Header
│   │   ├── items/             # ItemCard, ItemForm, DetailPanel
│   │   ├── search/            # SearchBar, FiltersBar
│   │   └── ui/                # Tag, Badge, Button, Modal...
│   └── pages/
│       ├── LoginPage.tsx
│       ├── InboxPage.tsx
│       ├── ListPage.tsx
│       ├── DetailPage.tsx
│       └── SearchPage.tsx
│
├── firestore.rules             # Règles de sécurité
├── firestore.indexes.json      # Index composites
├── firebase.json               # Config déploiement
└── .env.example                # Variables d'env à copier
```

---

## Modèle de données

```typescript
interface Item {
  id: string;
  type: "note" | "task" | "idea" | "project";
  title: string;
  content: string;
  tags: string[];
  domain: string;
  priority: 1 | 2 | 3;        // 1 = haute
  duration: number;             // minutes
  dueDate: number | null;       // timestamp
  links: string[];              // IDs d'autres items
  completed?: boolean;          // pour les tâches
  createdAt: number;
  updatedAt: number;
  userId: string;
}
```

**Collection Firestore :** `/users/{userId}/items/{itemId}`

---

## Mise en route

### 1. Créer le projet Firebase

1. Aller sur [console.firebase.google.com](https://console.firebase.google.com)
2. Créer un nouveau projet
3. Activer **Firestore Database** (mode Production)
4. Activer **Authentication** → méthode **Google**
5. Récupérer la config Web (Project Settings → Your apps)

### 2. Configurer l'environnement

```bash
cp .env.example .env.local
# Remplir les variables REACT_APP_FIREBASE_*
```

### 3. Installer et lancer

```bash
npm install
npm start
```

### 4. Déployer les règles Firestore

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules,firestore:indexes
```

### 5. Build & déploiement Firebase Hosting

```bash
npm run build
firebase deploy
```

---

## Architecture des données

### Liens bidirectionnels

- Chaque Item stocke `links: string[]` (IDs sortants)
- Les **backlinks** sont calculés côté client à partir du store complet
- Pour les grandes collections (>10k items), migrer vers un sous-document `backlinks` maintenu par Cloud Functions

### Offline

- Firestore IndexedDB persistence activée automatiquement
- Service Worker cache les assets statiques
- Les writes offline sont synchronisés à la reconnexion

### Sécurité

- Règles Firestore : chaque utilisateur ne peut accéder qu'à ses propres items
- Validation des types et de la structure côté Firestore rules

---

## Roadmap

- [ ] Mode offline complet (optimistic updates)
- [ ] Suggestions automatiques de liens (similarité titre/tags)
- [ ] Graphe de liens (visualisation D3)
- [ ] Export Markdown / JSON
- [ ] API Claude pour résumés et suggestions (base prête)
- [ ] Collaboration (partage d'items)
- [ ] Mobile app (Capacitor)
