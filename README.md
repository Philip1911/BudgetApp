# Budgetmanager

En dansk budgetapp i HTML, CSS og JavaScript. Appen gemmer dine oplysninger i browserens localStorage til den adresse, hvor du åbner den.

## Start appen

Kør `npm start` i projektmappen, og åbn [localhost:5173](http://localhost:5173). Du skal have Node.js installeret. Appen bruger ingen npm-pakker. Inter og ikonerne ligger i `assets`.

Ved første start vises eksempelbetalinger og budgetgrænser. **Fjern eksempler** på Overblik fjerner eksempelbetalingerne. Du kan ændre eller fjerne den samlede budgetgrænse under **Budgetindstillinger** og kategorigrænserne på de enkelte kategorisider.

## Fra formular til budget

1. [app.js](app.js) læser formularen, validerer felterne og samler dato, type, navn, beløb og kategori. [budget.js](budget.js) omsætter fx `125,50` til `12550` øre.
2. [storage.js](storage.js) gemmer betalingen, kategorierne og de øvrige indstillinger som JSON. En fremtidig enkeltbetaling gemmes som planlagt og kan registreres som gennemført i Historik. Hvis den gennemføres før den planlagte dato, får den dagens dato.
3. [budget.js](budget.js) summerer registrerede poster til saldo, månedsforbrug og kategoriforbrug. Prognosen lægger månedens planlagte og kommende faste poster til. Ved åbning får hver forfalden månedlig forekomst et ID bygget af reglen og datoen, så genindlæsning ikke registrerer den igen.
4. [views.js](views.js) viser beløbene som danske kroner. [styles.css](styles.css) indeholder appens faste rem-skala, Inter og de CSS-afledte kategorifarver.

Månedsgrænsen og kategorigrænserne gælder for hver måned. Månedsskifteren lader dig se forbrug og indtægter for en bestemt måned. **Saldo i dag** er på tværs af måneder og tager højde for en eventuel startsaldo.

## Aktiver

- [Inter af Rasmus Andersson](https://github.com/rsms/inter) · [SIL Open Font License](assets/Inter-OFL.txt)
- [Material Symbols fra Google](https://github.com/google/material-design-icons) · [Apache License 2.0](assets/Material-LICENSE.txt)
