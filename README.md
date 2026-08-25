# Ministère Abigail — Gestion d'église

Application web pour gérer membres, départements, événements, trésorerie et patrimoine.

**Stack :** React + Vite + Tailwind · **Supabase** (Auth + PostgreSQL) · **Netlify** (hébergement)

## Fonctionnalités

- **Multi-églises** : plusieurs congrégations sur la même plateforme
- **Modules ON/OFF** par église (membres, trésorerie, présence, chat, etc.)
- **Présences & absences** : détection des membres absents + alertes aux responsables
- **Chat** avec messages automatiques de relance aux absents
- **Événements & invitations** : génération automatique de visuels PNG
- Authentification Supabase, tableau de bord, départements, trésorerie, patrimoine

## Mise à jour base de données (obligatoire)

1. Exécutez `supabase/schema.sql` (si pas déjà fait)
2. Exécutez ensuite **`supabase/migration_v2_multi_church.sql`**
3. Créez votre première église dans l’app, puis ajoutez les membres

## 1. Préparer Supabase

1. Ouvrez votre projet : [https://ssqrrdcjyvcxeerowbvt.supabase.co](https://ssqrrdcjyvcxeerowbvt.supabase.co)
2. Allez dans **SQL Editor** → **New query**
3. Copiez-collez tout le contenu de `supabase/schema.sql` puis **Run**
4. **Authentication → Providers → Email** : activez l’email (désactivez la confirmation email en dev si besoin)
5. Créez un compte via l’app, puis passez-le en admin :

```sql
update public.profiles
set role = 'ADMIN'
where email = 'votre-email@exemple.com';
```

## 2. Lancer en local

```bash
cd frontend
cp .env.example .env
# renseigner VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Ouvrez http://localhost:3000

## 3. Déployer sur Netlify

1. Poussez ce dépôt sur GitHub (`paulewinnya25/eglise`)
2. Sur [Netlify](https://app.netlify.com) : **Add new site → Import from Git**
3. Sélectionnez le dépôt
4. Les réglages sont déjà dans `netlify.toml` :
   - Base directory : `frontend`
   - Build command : `npm run build`
   - Publish directory : `dist`
5. Ajoutez les variables d’environnement Netlify :
   - `VITE_SUPABASE_URL` = `https://ssqrrdcjyvcxeerowbvt.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = votre clé publishable Supabase
6. Dans Supabase → **Authentication → URL Configuration** :
   - Site URL = URL Netlify (ex. `https://votre-site.netlify.app`)
   - Redirect URLs = `https://votre-site.netlify.app/**`

## Structure

```
├── frontend/          # App React (déployée sur Netlify)
├── supabase/          # Schéma SQL + RLS
├── backend/           # Ancienne API Express (optionnelle, non utilisée pour Netlify)
└── netlify.toml
```

## Rôles

| Rôle | Accès |
|------|--------|
| ADMIN | Tout + modification des rôles |
| PASTOR | Lecture étendue, édition membres / événements |
| TREASURER | Trésorerie |
| DEPARTMENT_HEAD | Départements / événements / patrimoine |
| MEMBER | Consultation générale |

---

Ministère Abigail
