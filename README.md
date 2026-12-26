# AFRIKA YEELEN : site statique, paiement au prix exact
1. GitHub : remplacez tous les fichiers du dépôt par ceux-ci (à la racine).
2. Render (Static Site) : Build Command `node build.mjs`, Publish Directory `dist`.
3. Environment : `SASPAY_KEY` (droit PAYIN). C'est la seule variable.
4. Manual Deploy, puis ouvrez `https://VOTRE-SITE/etat.html`.
5. Firebase > Authentication > Authorized domains : ajoutez le domaine du site.

Après un nouveau produit ou un changement de prix : Manual Deploy.
La clé ne va jamais dans GitHub. admin.html : à ajouter à la racine.
