EV VAKANTIEPLANNER – TESTVERSIE 2

INSTALLEREN / PUBLICEREN
1. Pak dit ZIP-bestand uit.
2. Upload alle bestanden uit deze map (dus niet de map zelf) naar de hoofdmap van je GitHub-repository.
3. Commit de wijzigingen. GitHub Pages publiceert daarna de nieuwe versie.
4. Open de website op je Samsung in Chrome. Vernieuw de pagina volledig.
5. Als de oude versie blijft verschijnen: Chrome > Instellingen > Site-instellingen > Alle sites > jouw github.io-adres > Opslag wissen. Open daarna de website opnieuw en installeer eventueel opnieuw als app.

NIEUW IN TESTVERSIE 2
- GPS bepaalt de actuele startpositie (na toestemming in Chrome).
- Route wordt berekend vanaf de actuele positie naar de bestemming.
- Laadstations worden alleen meegenomen als ze maximaal 2 km van de route liggen.
- Kaart toont maximaal drie aanbevolen laadstations: rond de actieradius, eerder alternatief en volgend alternatief.
- Vermelding van netwerk, vermogen, aantal laadpunten en ligging bij Raststätte/Autohof/servicegebied als die gegevens in OpenStreetMap staan.
- Knop om GPS opnieuw te bepalen en advies te verversen.
- Onbekend laadvermogen of aantal laadpunten wordt niet automatisch uitgesloten.

BRONNEN EN BEPERKINGEN
- Route: OSRM demo-router.
- Geocoding, laadstations en servicegebieden: OpenStreetMap / Nominatim / Overpass.
- Externe gratis diensten kunnen traag zijn, limieten hanteren of tijdelijk niet reageren.
- De 2 km wordt berekend als hemelsbrede afstand tot de berekende route. De werkelijke omrijafstand kan groter zijn.
- De drie stations zijn aanbevelingen op basis van positie langs de route, niet op basis van live beschikbaarheid.
- Raststätte/Autohof wordt alleen herkend als de relevante OSM-tags of naam beschikbaar zijn. "Niet vastgesteld" betekent niet dat er geen voorzieningen zijn.
- Vermogen, laadpunten, openingstijden en voorzieningen zijn in OSM niet overal compleet.
- GPS werkt alleen als de site via HTTPS wordt geopend en je Chrome toestemming geeft.
- De routeplanner berekent zelf een autoroute vanaf GPS naar bestemming; hij importeert geen bestaande Google Maps-route.
- Dit is een prototype en geen gegarandeerde navigatie- of laadservice.
