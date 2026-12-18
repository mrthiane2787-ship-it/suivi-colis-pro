# CF — application mobile de paiement et de messagerie

Application mobile **iOS et Android** en français, construite avec **Expo (React Native) + Expo Router**
et un backend **Supabase** (authentification, base PostgreSQL avec RLS, temps réel, fonctions Edge).

## Fonctionnalités

| Écran | Contenu |
| --- | --- |
| **Connexion / Inscription** | E-mail + mot de passe, réinitialisation, profil créé automatiquement |
| **Accueil** | Actions rapides (Envoyer, Contacts, Discuter, Historique), contacts récents avec boutons **Appeler** et **Écrire**, activité récente, badge de notifications |
| **Paiements** | Envoi d'argent, historique filtrable (tout / envoyés / reçus), détail d'une transaction |
| **Messages** | Boîte de réception avec non-lus, conversations en temps réel, bouton d'appel dans l'en-tête |
| **Contacts** | Recherche par nom ou téléphone ; appeler, écrire ou payer en un geste |
| **Profil** | Informations personnelles, mot de passe, préférences, déconnexion |
| **Notifications** | Centre de notifications + préférences (push, paiements, messages, compte) |

Les appels passent par le composeur natif du téléphone (`tel:`).

## Paiements : à configurer par le propriétaire

CF **n'intègre aucun prestataire de paiement et ne fixe ni devise ni frais**. Tant que rien n'est configuré,
l'écran d'envoi l'indique et la fonction `create-payment` répond `501`.

Pour activer les paiements :

1. Implémentez l'interface `PaymentProvider` dans `supabase/functions/_shared/providers.ts`
   pour le prestataire de votre choix, et ajoutez-le au registre `providers`.
2. Définissez les secrets côté serveur :
   ```bash
   supabase secrets set PAYMENT_PROVIDER=<clé du registre> PAYMENT_CURRENCY=<code ISO 4217>
   # + les identifiants exigés par votre prestataire
   ```
3. Définissez `EXPO_PUBLIC_PAYMENT_CURRENCY` (même code ISO) dans `.env`.
4. Si votre prestataire confirme les paiements de façon asynchrone, ajoutez une fonction Edge de webhook
   qui met à jour `transactions.status` (clé `service_role`) : les notifications sont générées automatiquement.

Les transactions sont **en lecture seule** pour l'application : seules les fonctions serveur peuvent les écrire.

## Installation

```bash
npm install
cp .env.example .env   # puis renseignez les valeurs
```

### Backend Supabase

```bash
supabase link --project-ref <votre-projet>
supabase db push                                   # applique supabase/migrations
supabase functions deploy create-payment
supabase functions deploy send-push --no-verify-jwt
supabase secrets set PUSH_WEBHOOK_SECRET=<valeur aléatoire>
```

Puis, dans le tableau de bord Supabase, créez un **Database Webhook** : table `notifications`, événement
`INSERT`, cible la fonction `send-push`, avec l'en-tête `x-webhook-secret: <PUSH_WEBHOOK_SECRET>`.

### Lancer l'application

```bash
npx expo start          # puis « i » (iOS) ou « a » (Android)
npm run typecheck
```

Les notifications push nécessitent un appareil physique, un build de développement
(`npx eas-cli@latest build --profile development`) et `EXPO_PUBLIC_EAS_PROJECT_ID`.
Avant publication, remplacez `com.example.cf` dans `app.json` par vos identifiants.

## Sécurité

- Row Level Security sur toutes les tables ; chaque utilisateur ne voit que ses conversations,
  notifications et transactions.
- Les noms et téléphones des profils sont visibles des utilisateurs connectés (nécessaire pour les contacter).
- Les jetons push sont stockés dans une table privée (`push_tokens`).
- Sessions persistées sur l'appareil et rafraîchies automatiquement.

## Structure

```
src/app/                 Écrans (Expo Router)
  (auth)/                Connexion, inscription
  (tabs)/                Accueil, Paiements, Messages, Profil
  conversation/[id].tsx  Conversation
  transaction/[id].tsx   Détail d'une transaction
  send.tsx, contacts.tsx, notifications.tsx, notification-settings.tsx, edit-profile.tsx
src/components/          Composants d'interface
src/lib/                 Supabase, authentification, paiements, notifications, thème
supabase/migrations/     Schéma SQL et politiques RLS
supabase/functions/      create-payment, send-push
```
