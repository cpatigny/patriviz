# Dashboard Financial Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simplifier le cockpit financier, rendre ses diagnostics explicables à la demande, et harmoniser sa navigation sur desktop et mobile.

**Architecture:** Conserver le chargement serveur et les modèles financiers existants. Réutiliser les composants Recharts et les primitives de navigation de Patriviz, puis isoler les interactions client uniquement là où un tooltip, un sélecteur ou un graphique l’exige.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS, Recharts, Testing Library, Jest, Playwright.

**Spec:** `.impeccable/surfaces/dashboard.md`

## Global Constraints

- Conserver le logo, les polices et les thèmes clair/sombre existants.
- Ne pas modifier les formules financières sans test métier explicite.
- Afficher le patrimoine total seul par défaut ; limiter les comparaisons volontaires à trois comptes.
- Toutes les explications secondaires sont accessibles au clavier et révélées à la demande.
- La navigation mobile conserve les cinq analyses dans une seule rangée scrollable.

---

### Task 1: Navigation latérale et identité

**Files:**

- Modify: `components/app/app-shell.tsx`
- Modify: `components/app/app-shell-desktop-nav.tsx`
- Modify: `lib/constants/navigation.ts`
- Test: `components/app/app-shell.test.tsx`
- Test: `components/app/app-shell-desktop-nav.test.tsx`

**Interfaces:**

- Consumes: `AuthenticatedAppUser`, `APP_NAVIGATION_ITEMS`, `APP_SECONDARY_NAVIGATION_ITEMS`.
- Produces: une sidebar scrollable avec icônes, préférences séparées, identité et déconnexion directe.

- [ ] Écrire les tests échouant sur les icônes, les rayons réduits, le scroll, l’identité visible et l’absence de menu profil desktop.
- [ ] Exécuter les tests ciblés et confirmer les échecs attendus.
- [ ] Implémenter la sidebar et conserver le comportement mobile actuel.
- [ ] Exécuter les tests ciblés jusqu’au vert.

### Task 2: Navigation d’analyse responsive

**Files:**

- Modify: `app/dashboard/_components/dashboard-analysis-navigation.tsx`
- Test: `app/dashboard/_components/dashboard-analysis-navigation.test.tsx`

**Interfaces:**

- Consumes: `DashboardAnalysis` et le paramètre d’URL `analysis`.
- Produces: cinq liens sur une rangée scrollable, avec onglet actif au rayon standard.

- [ ] Écrire un test échouant sur la sémantique scrollable et l’absence de grille mobile.
- [ ] Vérifier l’échec attendu.
- [ ] Implémenter le conteneur horizontal, les cibles tactiles et les styles actifs cohérents.
- [ ] Vérifier le test ciblé.

### Task 3: Qualité des données et rapprochement YTD

**Files:**

- Modify: `app/dashboard/_components/dashboard-cockpit-section.tsx`
- Modify: `app/dashboard/_services/dashboard-cockpit-model.ts`
- Test: `app/dashboard/_components/dashboard-cockpit-section.test.tsx`
- Test: `app/dashboard/_services/dashboard-cockpit-model.test.ts`

**Interfaces:**

- Consumes: diagnostics de couverture, ligne annuelle courante et transactions YTD.
- Produces: raisons accessibles à la demande et libellé exact de la période de rapprochement.

- [ ] Écrire les tests échouant sur le détail à la demande et la nouvelle explication de période.
- [ ] Vérifier les échecs attendus.
- [ ] Ajouter un détail accessible par diagnostic avec conséquence et action corrective quand disponible.
- [ ] Remplacer la copie « fin d’année » par « valorisation récente » sans inventer de disponibilité de données.
- [ ] Vérifier les tests du cockpit et du modèle.

### Task 4: Répartition et comparaison des comptes

**Files:**

- Modify: `app/dashboard/_components/dashboard-cockpit-section.tsx`
- Modify: `app/dashboard/_components/wealth-evolution-chart.tsx`
- Test: `app/dashboard/_components/dashboard-cockpit-section.test.tsx`
- Test: `app/dashboard/_components/wealth-evolution-chart.test.tsx`

**Interfaces:**

- Consumes: allocation par classe d’actifs et séries de comptes.
- Produces: donut Recharts compact et patrimoine total seul tant qu’une comparaison n’est pas demandée.

- [ ] Écrire les tests échouant sur le vrai graphique circulaire et la sélection vide par défaut.
- [ ] Vérifier les échecs attendus.
- [ ] Extraire/réutiliser le rendu Recharts compact avec tooltip et résumé accessible.
- [ ] Renommer l’action en « Comparer des comptes » et supprimer les doublons visuels sélection/légende.
- [ ] Vérifier les tests ciblés.

### Task 5: Traitement financier des graphiques et vérification

**Files:**

- Modify: `components/ui/money-chart.tsx`
- Modify: `app/dashboard/_components/wealth-evolution-chart.tsx`
- Modify: `app/dashboard/_components/investment-value-chart.tsx`
- Test: `components/ui/money-chart.test.tsx`
- Test: `app/dashboard/_components/wealth-evolution-chart.test.tsx`
- Test: `app/dashboard/_components/investment-value-chart.test.tsx`

**Interfaces:**

- Consumes: primitives communes de graphique et séries financières existantes.
- Produces: grille discrète, dernière valeur identifiable, tooltip/crosshair et séries secondaires atténuées.

- [ ] Écrire les assertions échouant sur les primitives visuelles et les séries.
- [ ] Vérifier les échecs attendus.
- [ ] Implémenter les styles partagés sans animation décorative ni nouvelle dépendance.
- [ ] Exécuter tests ciblés, tests dashboard/app-shell, typecheck, lint, build et détecteur Impeccable.
- [ ] Inspecter une fois les rendus desktop/mobile, clair/sombre, puis corriger les défauts observés en un lot.
