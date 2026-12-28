# EV Vakantieplanner – eerste testversie

## Wat werkt in deze versie
- Route invoeren met vertrek- en bestemming.
- Autoroute tonen op een OpenStreetMap-kaart (OSRM-routering).
- Laadstations in de buurt van de route ophalen uit OpenStreetMap via Overpass.
- Filteren op bekende exploitant (Fastned, IONITY, Tesla, Allego, Shell, overige).
- Filteren op vermogen, aantal laadpunten en voorzieningen voor zover die in OpenStreetMap zijn ingevuld.
- Drie relevante stations tonen: laatste vóór het doelpunt rond je actieradius, dichtstbijzijnde rond je actieradius en eerstvolgende erna.
- Station selecteren en Google Maps-navigatie openen.
- PWA-bestanden en service worker voor installatie op Android.

## Belangrijke beperkingen
Dit is een functioneel prototype, geen betrouwbare productie-laadplanner:
- OpenStreetMap-gegevens zijn niet volledig. Veel stations hebben geen gestructureerde gegevens voor kW, laadpunten of voorzieningen. Bij ingestelde minimumfilters worden stations met onbekende waarden bewust weggelaten.
- Actuele vrije laadpunten/bezetting is niet beschikbaar via deze databron.
- De exploitant wordt afgeleid uit OSM-tags en kan ontbreken of onjuist zijn.
- De routeafstand van laadstations is een benadering langs de routepolyline; de app controleert niet of een station direct bereikbaar is vanaf de rijbaan.
- Route- en zoekdiensten zijn publieke demo-endpoints met gebruikslimieten; niet geschikt voor grootschalig of gegarandeerd gebruik.
- De app gebruikt internet voor kaarttegels, geocoding, route en laadstationdata. De offline modus bewaart alleen de app-shell.
- De kaart gebruikt Leaflet en externe kaarttegels.

## Installeren op Samsung Galaxy A52
Een PWA kan alleen via een HTTPS-webadres worden geïnstalleerd (of localhost voor ontwikkeling). Een ZIP of lokaal HTML-bestand kan niet rechtstreeks als installeerbare PWA werken.

1. Pak de ZIP uit op een computer.
2. Publiceer de inhoud van deze map op een HTTPS-host, bijvoorbeeld GitHub Pages.
3. Open de HTTPS-link op de Samsung in Chrome.
4. Open het Chrome-menu (⋮) en kies **App installeren** of **Toevoegen aan startscherm**.
5. Start daarna via het nieuwe startschermicoon.

## GitHub Pages in het kort
1. Maak op GitHub een nieuwe repository, bijvoorbeeld `ev-vakantieplanner`.
2. Upload alle bestanden uit deze map naar de hoofdmap van de repository.
3. Ga naar Settings → Pages.
4. Kies Deploy from a branch, selecteer `main` en `/ (root)`, en sla op.
5. Open de getoonde `https://...github.io/...`-URL op je telefoon.

## Testadvies
Begin met bijvoorbeeld:
- Vertrek: Zutphen
- Bestemming: Antwerpen
- Actieradius: 200 km
- Zoekmarge: 35 km

Zet de minimumwaarden tijdelijk op 0 kW en 1 laadpunt om meer OSM-resultaten te zien. Verhoog daarna de filters. Controleer laadgegevens altijd bij de aanbieder.
