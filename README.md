# FLIP

[Vokabel-App öffnen](https://flip-lernen.github.io/)

Bisherige Adresse: https://pascalruddat17-byte.github.io/FLIP/ – bleibt vorerst erreichbar. Beide Adressen verwenden dieselben Supabase-Konten und Cloud-Speicherstände. Browserdaten und Admin-Gerätebindungen sind pro Webadresse getrennt. Ein Admin-Gerät auf der neuen Adresse muss daher über ein bestehendes freigegebenes Gerät bestätigt werden. Noch nicht synchronisierte lokale Karten vor einem Wechsel auf der bisherigen Adresse sichern bzw. synchronisieren.

## Accounts

Anmelden mit Benutzername und Passwort, ohne persönliches E-Mail-Konto. Neue Accounts warten auf Freigabe durch **Emoolio**. Danach lassen sie sich auf weiteren Geräten benutzen. Boxen, Karten, Lernstand, Streak, Münzen, Kosmetik, Entwürfe und Tastenbelegungen werden im Konto gespeichert.

Beim ersten Anmelden eines neuen Kontos wird der lokale Stand übernommen. Bei bestehenden Cloud-Konten können lokale Karten zusätzlich importiert werden. Bei gleichzeitigen Änderungen auf mehreren Geräten verhindert eine Revisionsprüfung stilles Überschreiben; beim Zusammenführen bleiben Cloud-Münzen und Cloud-Fortschritt erhalten.

**Admin:** Emoolio bleibt der einzige Besitzer. Das erste Admin-Gerät wird einmalig verbunden. Weitere Browser melden sich mit demselben Konto an, wählen einen Gerätenamen und stellen eine Anfrage. Ein bereits freigegebenes Gerät bestätigt sie unter „Admin-Panel → Geräte“ nach Abgleich des achtstelligen Prüfcodes. Alle freigegebenen Geräte können Geräteanfragen bearbeiten, Rollen verwalten und Debug verwenden.

Die Gerätebindung gilt pro Browserprofil. Der geheime zufällige Geräteschlüssel bleibt ausschließlich lokal; die Datenbank speichert seinen Hash. Der bisherige Browser wird bei der Migration automatisch übernommen. Freigegebene Geräte können andere Geräte sperren, aber ihren eigenen Zugriff nicht entziehen. Nach Löschen sämtlicher freigegebener Browserprofile ist eine Wiederherstellung über die Datenbankverwaltung nötig. Karten und Spielstand bleiben unabhängig davon im Konto erhalten.

Account- und Geräteanfragen werden in der sichtbaren App alle 30 Sekunden aktualisiert. Wartende Geräte prüfen ihren Status alle zehn Sekunden; nach Bestätigung öffnet sich derselbe Cloud-Account. Es werden keine E-Mails oder Hintergrund-Push-Nachrichten versendet.

## Technischer Stand

- Supabase-Projekt: FLIP; Region Irland; Auth-Anmeldung mit Passwort, öffentliche Registrierung aktiviert, E-Mail-Bestätigung ausgeschaltet.
- `account-config.js` enthält ausschließlich die öffentliche Projekt-URL und den Publishable-Key. Keine privaten Server-Schlüssel oder Passwörter.
- Datenbanktabellen sind durch RLS und entzogene direkte Tabellenrechte geschützt. Autorisierte RPCs prüfen Nutzer-ID, Freigabe und bei Admin-Aktionen zusätzlich die Browserbindung.
- Migration: `backend/schema.sql`, danach `backend/bind-admin-device.sql` sowie `backend/account-directory.sql`, `backend/operators.sql` `backend/roles.sql` und `backend/admin-devices.sql` und `backend/banners.sql`. Auf dem bestehenden FLIP-Projekt sind alle bereits angewendet; nicht erneut ausführen.
- Besitzer wird ausschließlich privat in `flip_private.admin` provisioniert, niemals anhand eines vom Browser gesendeten Namens oder des ersten öffentlichen Signups.
- Intern werden technische Adressen wie `name@accounts.flip-app.invalid` verwendet. Nutzer geben nur ihren Benutzernamen ein. E-Mail-basierte Passwortwiederherstellung steht deshalb nicht zur Verfügung.
- Die Münzwirtschaft ist eine clientseitige Lernfunktion. Sie ist kein gegen Manipulation abgesichertes Bezahlsystem. Der Debug-Bonus wird ausschließlich vom Server nach Admin-Prüfung vergeben.

## Prüfung

`node --test tests/*.test.cjs`

61 Tests prüfen Speicherseparation, Migration und Deduplizierung, Ausschluss von Zugangsdaten aus Snapshots, Freigabe-Sperren und Admin-Sperren. Zusätzlich wurde `backend/access-tests.sql` auf der echten Datenbank ausgeführt: wartende Nutzer gesperrt; Daten zwischen Konten getrennt; veraltete Revisionen abgelehnt; anonyme Zugriffe gesperrt; Admin-Bindung nur einmal durch den Besitzer möglich; Debug-Münzen nur mit gültigem Gerät. Alle Testdaten wurden per Transaktions-Rollback verworfen.

Das vollständige Quellpaket liegt zusätzlich in `FLIP_Accounts_Vorbereitung.zip`.

## Admin-Accountübersicht und Nutzungszeit

Im Admin-Panel zeigt „Alle Accounts“ alle Nutzer mit einer erfolgreichen Anmeldung. Suche nach Benutzername ohne Beachtung der Großschreibung, 50 Einträge pro Seite. Angezeigt werden ausschließlich Benutzername, ungefähre aktive Nutzungszeit und letzte Anmeldung; keine E-Mails, Kennwörter, Passworthashes oder internen IDs. Die Freigabe-Anfragen bleiben in einem separaten Tab.

Die aktive Zeit beginnt mit dieser Version bei null. Sie wird serverseitig anhand von Aktivitätsmeldungen ermittelt: sichtbare, fokussierte App; Pause nach einer Minute ohne Eingabe; Zeitlücken über 45 Sekunden zählen nicht nachträglich. Verbindungsabbrüche können die Zeitmessung verkürzen. Mehrere Tabs/Geräte werden pro Nutzer über eine gesperrte Datenbankzeile zusammengeführt. Diese ungefähre Zeit ist eine Nutzungsübersicht, keine präzise Arbeitszeiterfassung. Die App informiert Nutzer bei der Anmeldung und im Accountmenü über die Erfassung und Sichtbarkeit für Emoolio und Rollen mit dem Recht zur Nutzungszeit.

`backend/directory-tests.sql` wurde auf der echten Datenbank ausgeführt und bestand: Zugriffssperren, aktive Zeit, lange inaktive Lücken, Admin-Gerät, Suche, ausgeschlossene Zugangsdaten, Anmeldefilter und Seitennavigation. Sämtliche Teständerungen wurden zurückgerollt.

## Rollen und Sperren

„Admin-Panel → Alle Accounts → Rolle“ ersetzt den Operator-Schalter. „Rollen → Neue Rolle“ erstellt eine benannte Rolle mit zehn unabhängig serverseitig geprüften Rechten:

| Recht | Wirkung |
| --- | --- |
| Spielerübersicht | Benutzernamensuche und Liste |
| Nutzungszeit ansehen | Aktive Zeit als eigene Spalte |
| Letzte Anmeldung ansehen | Anmeldezeit als eigene Spalte |
| Accountstatus ansehen | Aktiv, wartend, abgelehnt oder gesperrt |
| Rollen ansehen | Rollennamen der Spieler |
| Offene Anfragen ansehen | Freigabe-Warteliste |
| Accounts freigeben | Neue Anfragen akzeptieren |
| Anfragen ablehnen | Neue Anfragen ablehnen |
| Nutzer bannen | Online-Zugriff auf bestehende Accounts sperren |
| Nutzer entbannen | Online-Zugriff wiederherstellen |

Die Spielerübersicht wird für ihre Spalten und Bannaktionen benötigt, die Anfragenübersicht für Freigeben/Ablehnen. Fehlende Voraussetzungen meldet der Editor. Rollen erstellen, ändern und zuweisen sowie Debug bleiben auf freigegebenen Geräten beim Besitzer. Bestehende Operatoren behalten ihre bisherigen Leserechte. Pro Nutzer gilt eine eigene Rolle; „Nutzer“ entfernt sämtliche Verwaltungsrechte. Änderungen an einer Rolle gelten für alle ihre Mitglieder.

Ein Bann löscht keine Karten und kein Konto. `flip_load`, `flip_save`, Aktivitätsmeldungen und alle delegierten Verwaltungsaktionen werden bei gesperrten Nutzern sofort serverseitig abgewiesen. Die offene App prüft den Status alle 15 Sekunden und bei erneutem Fokus und zeigt die Sperre. Ein bestehender Auth-Token wird dadurch nicht ungültig; er erlaubt weiterhin nur die eigene Identität mit Sperrstatus. Bereits lokal vorhandene Daten können nicht von einem fremden Gerät gelöscht werden. Der Besitzer kann nicht gebannt oder umgestuft werden; Rollen mit Moderationsrechten können nur vom Besitzer gebannt werden. Delegierte Nutzer können sich weder selbst entbannen noch Rechte verleihen.

`backend/roles-tests.sql` prüft mit vollständigem Transaktions-Rollback: Eigentümerschutz, freie Rollen, Rechteabhängigkeiten, Feldfilterung, unabhängig gewährte/entzogene Aktionen, Sperre für Lesen/Schreiben/Aktivität, Debug-Abweisung, direkte Tabellenzugriffe und anonyme Nutzer. `backend/roles-dry-run.sql` kombiniert Migration und diese Tests ohne persistente Änderungen. Historische Tests für das binäre Operator-System gelten nur vor `roles.sql`.

## Installation

App-Name, Browser-Titel und Kurzname sind **FLIP**. `manifest.webmanifest`, Favicon, Apple-Touch-Icon und PNGs in 192/512 Pixeln verwenden dasselbe Logo wie die App. Alle Pfade sind relativ, damit `/FLIP/` und eine spätere eigene Domain funktionieren. Im Accountmenü steht „FLIP installieren / verknüpfen“; wenn der Browser keinen Installationsdialog bereitstellt, zeigt der Button die passenden Schritte. Eine alte, bereits angelegte Verknüpfung muss gegebenenfalls entfernt und neu angelegt werden. Eine geräteübergreifende Installation wurde nicht getestet.

Der Service Worker speichert ausschließlich die öffentlichen App-Dateien für Offline-Starts; keine Supabase-/API-Antworten oder Accountdaten. Er versucht zuerst das Netzwerk und verwendet bei Verbindungsfehlern den lokalen App-Cache. Eine neue Domain darf erst nach Registrierung/Verifizierung und korrekten DNS-Einträgen in GitHub Pages eingetragen werden. Die bestehende Adresse bleibt bis dahin funktionsfähig.

## Admin- und Rollenmenü

Die Verwaltung hat eine Seitenleiste (auf Handys eine kompakte obere Navigation) für Spieler, Account-Anfragen, Rollen und Geräte. Spieler werden mit Namenskürzeln, Rollen- und Statusabzeichen angezeigt. Rollen besitzen eigene Karten und einen Editor mit getrennten Bereichen „Ansehen“ und „Aktionen“. Abhängige Ansichtsrechte werden beim Auswählen automatisch aktiviert. Die Rollenzuweisung zeigt vor dem Speichern die enthaltenen Rechte. Geräteanfragen erscheinen mit Namen, Datum und Prüfcode; freigegebene und gesperrte Geräte bleiben getrennt erkennbar.

`backend/admin-devices.sql` wurde angewendet und zuvor zusammen mit `backend/admin-devices-tests.sql` in einer vollständig zurückgerollten Transaktion getestet. Geprüft: vorhandene Bindung übernehmen; nur Besitzer darf Anfragen stellen; wartende Geräte können weder sich selbst freigeben noch auf Cloud/Admin/Debug zugreifen; ein bestätigtes Gerät kann weitere Geräte bestätigen; eine Sperre blockiert auch den alten Einzelschlüssel; das aktuelle Gerät bleibt geschützt; RLS, keine geheimen Felder und keine anonymen/direkten Tabellenzugriffe. `backend/roles-tests.sql` ist für die neue Geräteverwaltung angepasst. Historische Tests für die erste Gerätebindung gelten nur vor `admin-devices.sql`.

## Erste Online-Anmeldung und Offline-Lernen

Der Gastzugang „Erst einmal lokal lernen“ ist entfernt. Alte Gast-Startmarkierungen öffnen die App nicht mehr. Die erste Nutzung braucht eine erfolgreiche Online-Anmeldung, Account-Freigabe und einen geladenen/gespeicherten Account-Speicherstand. Vorhandene lokale Gastkarten bleiben für die Übernahme nach der Anmeldung erhalten.

Nach erfolgreicher Online-Prüfung können die bereits in diesem Browser gespeicherten Karten desselben angemeldeten Kontos offline geöffnet werden. Änderungen bleiben als ausstehend markiert; beim Wiederverbinden werden Status, Gerätefreigabe und Cloud-Revision erneut geprüft, bevor synchronisiert wird. Offline gibt es keine Rollen-, Admin- oder Debug-Aktionen. Abmelden sowie bekannt gewordene Sperren oder entzogene Gerätefreigaben verwerfen die lokale Offline-Freigabe. Bereits heruntergeladene lokale Karten können technisch nicht aus der Ferne zurückgerufen werden. Diese lokale Freigabe ist keine serverseitige Authentifizierung; sämtliche Cloud-Aktionen prüfen weiterhin den aktuellen Accountstatus.

Offline-Starts setzen voraus, dass die App-Dateien zuvor vollständig im Browser gespeichert werden konnten. Die Dateicache- und Freigabeinformationen gelten jeweils für die aktuelle Webadresse und das Browserprofil. Bei einem neuen Gerät oder der neuen Webadresse ist zuerst eine Online-Anmeldung nötig.

## Banner und Debug im Admin-Panel

Nur Emoolio auf einem freigegebenen Gerät sieht die Tabs **Banner** und **Debug**. Der bisherige separate Debug-Schalter entfällt. Der Bonus von 50 Münzen bleibt serverseitig geschützt.

Unter Banner gibt es drei Bereiche:

- **Platzierung:** Bildschirm in der interaktiven Vorschau wählen, Platz anklicken, Anzahl zwischen null und drei einstellen und speichern. Verfügbar: Startseite oben/unten, Boxansicht unten, Lernkopf, unter der Lernkarte und Shop oben. Bei mehreren passenden Inhalten wird beim Bildschirmwechsel zufällig ausgewählt; ein Banner erscheint pro Platz höchstens einmal. Ohne Inhalte bleibt der Platz unsichtbar.
- **Inhalte:** Bilder (JPEG, PNG, WebP; maximal 8 MiB) und Videos (MP4, WebM; maximal 25 MiB) hochladen, Vorschau prüfen, Titel und Plätze auswählen und aktivieren. Vorhandene Medien können erneut verwendet werden. Inhalte lassen sich pausieren. Uploads erfolgen in 6-MiB-Abschnitten mit Wiederaufnahme bei vorübergehenden Verbindungsfehlern. Videos starten stumm; die automatische Wiedergabe hängt vom Browser ab.
- **Aufrufe:** Nach Banner und Benutzername filtern, Gesamtaufrufe und unterschiedliche Nutzer ansehen. Je Benutzername werden Aufrufe und letzter Aufruf angezeigt. Es werden keine Kennwörter, E-Mails oder internen Nutzer-IDs ausgegeben.

Ein Aufruf wird erst nach mindestens einer Sekunde mit mindestens 50 Prozent sichtbarer, geladener Bannerfläche in einer fokussierten App gezählt. Admin-Vorschauen zählen nicht. Wiederholte Übertragungen derselben Ereignis-ID werden ignoriert; pro Nutzer und Banner sind maximal zwölf Aufrufe pro Minute möglich. Das ist eine ungefähre Sichtbarkeitsmessung, keine bestätigte Betrachtung oder abrechnungsfähige Werbemessung. Browserblockaden, Offline-Nutzung und Verbindungsfehler können Zählungen verhindern. Die personenbezogene Erfassung wird bei Anmeldung und im Accountmenü kenntlich gemacht; sie ist ausschließlich für den Besitzer sichtbar.

Medien liegen im privaten Supabase-Storage-Bucket `flip-banners`. Der Server stellt zeitlich begrenzte Upload-Tickets und Leseberechtigungen aus. Andere Formate, direkte öffentliche Listen und unberechtigte Uploads sind gesperrt. Signierte Medienlinks gelten 15 Minuten. Die App erneuert diese und speichert Medien nicht im Service-Worker-Cache. Historische aggregierte Aufrufzahlen bleiben erhalten; Ereignis-IDs für die Wiederholungsprüfung werden nach zwei Tagen bei neuen Meldungen bereinigt. Es gibt keine automatische Anbindung an AdMob oder andere Werbenetzwerke.

`backend/banners.sql` ist auf dem bestehenden Projekt angewendet. `backend/banners-dry-run.sql` und anschließend `backend/banners-tests.sql` bestanden auf der echten Datenbank: Besitzer-/Geräteprüfung, private Uploads, Format-/Größenprüfung, Layout und Revisionen, Feed- und Aufrufrechte, Zuordnung zur angemeldeten Identität, Wiederholungsprüfung, Ratenlimit sowie Sperren für wartende, anonyme und entzogene Geräte. Testdaten wurden vollständig zurückgerollt. Die JavaScript-Tests prüfen zusätzlich die Upload-Wiederaufnahme bei verlorener Bestätigung. Ein echter Bild-/Video-Upload mit anschließendem Abspielen im angemeldeten Admin-Browser wurde noch nicht vollständig getestet.

## Lernansicht ohne Seitenscrollen

`learn-layout.css` verteilt die sichtbare Höhe (`100dvh`) auf Kopfzeile, Fortschritt, Karte, Hinweise und optionales Banner. Die Karte erhält den verbleibenden Platz. Auch bis zu drei Banner unter der Karte bleiben in einer Reihe, statt die Lernansicht nach unten zu verlängern. Die Karte bleibt in jeder Bildschirmausrichtung hochkant. Andere App-Bereiche bleiben scrollbar. `learn-layout.js` passt längere Vokabeln und Übersetzungen an den verfügbaren Kartenplatz an, auch beim Drehen und Ändern der Fensterhöhe. Die bestehenden Wisch- und Tastaturaktionen bleiben erhalten.

Syntaxprüfung und die bestehenden 46 Tests bestanden. Automatische Messungen der neuen Darstellung auf mehreren Bildschirmgrößen konnten in dieser Ausführungsumgebung nicht abgeschlossen werden, da kein funktionsfähiger lokaler Browser verfügbar war.


### iPad und Tablets

Ab 700 Pixeln Breite und mindestens 550 Pixeln Höhe verwendet die Lernansicht eine eigene Tablet-Aufteilung: Boxname links, Fortschrittszahl rechts und Fortschrittsbalken über die volle Breite. Die Karte ist im verfügbaren Bereich zentriert. Wischhinweise und Fachstatus teilen sich die untere Zeile. Schrift und Innenabstände sind für Tablets vergrößert; eingeblendete Banner und sichere Bildschirmränder werden weiter berücksichtigt. In schmalem Split View greift automatisch die kompakte Ansicht. Ein echter iPad-/Safari-Test steht aus.


### Kartenformat

Die Lernkarte behält jetzt in Hoch- und Querformat das Seitenverhältnis 5:7. Eine eigene, auf die verbleibende Fläche begrenzte Kartenfläche und Größenanpassung per ResizeObserver berücksichtigen Bildschirmdrehung, Banner und Split View. Die Karte wird höchstens 480 Pixel breit auf Tablets und 410 Pixel auf schmalen Bildschirmen; reicht die Höhe nicht aus, wird die ganze Karte kleiner. Die Schriftanpassung arbeitet danach mit dem tatsächlich verfügbaren Platz. Eine Prüfung auf einem echten iPad steht weiterhin aus.


## Automatische Freigabe neuer Accounts

Unter **Admin-Panel → Anfragen** kann Emoolio auf einem freigegebenen Gerät „Neue Accounts automatisch freigeben“ ein- oder ausschalten und speichern. Die Einstellung ist serverseitig und gilt auf beiden FLIP-Adressen. Sie startet ausgeschaltet. Eingeschaltet erhalten ausschließlich künftig neu registrierte Nutzer sofort den normalen Accountstatus `approved`. Wartende/abgelehnte/gesperrte Bestandsaccounts werden nicht verändert. Rollen, Besitzerrechte und die manuelle Freigabe neuer Admin-Geräte bleiben davon unabhängig.

`backend/registration.sql` wurde angewendet. Die Datenbanktests aus `backend/registration-dry-run.sql` und `backend/registration-tests.sql` bestanden mit vollständigem Rollback: geschützter Besitzer-/Gerätezugriff, neue Accounts bei ein/aus, keine nachträgliche Freigabe, keine automatischen Rollen oder Geräte, veraltete Revisionen, ungültige Werte, entzogene Geräte und anonyme Nutzer. Der unveränderte ausgeschaltete Startzustand wurde anschließend bestätigt. Zwei zusätzliche Frontendtests prüfen Bedienrechte, ungespeicherte Eingaben und Änderungen von mehreren Geräten. Insgesamt bestehen 48 JavaScript-Tests. Der echte iPad-/Safari-Test steht weiterhin aus.


## Bannergröße nach Inhalt

Banner übernehmen nach dem Laden das echte Seitenverhältnis des Bilds bzw. die Videoabmessungen aus den Metadaten. Breite und Höhe passen gemeinsam in den jeweiligen Platz; Hochformat wird nicht mehr in eine feste breite Fläche gepresst. Auf normalen Seiten beträgt die maximale Höhe 420 Pixel und ist zusätzlich an die Bildschirmhöhe gebunden. Im Lernkopf gilt ein kleineres Budget bis 68 Pixel, unter der Lernkarte bis 160 Pixel. Mehrere Banner bleiben nebeneinander und zentriert; die Lernkarte passt sich an den verbleibenden Platz an.

Die Bearbeitungsvorschau und die Inhaltsübersicht verwenden ebenfalls das Medienformat. Mediathek und Miniaturvorschauen zeigen den vollständigen Inhalt. Neue Banner starten mit „Vollständig anzeigen“. Bestehende gespeicherte Darstellungsoptionen bleiben erhalten; die tatsächlichen Bannerrahmen verwenden jetzt das Medienformat. 50 JavaScript-Tests bestehen, einschließlich Bildmaßen, Video-Metadaten, Formatwechsel und noch fehlenden Abmessungen. Ein realer Medien-/Safari-Darstellungstest steht weiterhin aus.


## Lernrunde beenden, Banner-Messung und Accounts löschen

Die Lernansicht besitzt oben einen berührungsfreundlichen Button „Beenden“, der zur Startseite führt. Bereits gespeicherte Antworten bleiben erhalten; eine noch laufende Wischanimation wird abgebrochen, damit keine verspätete Antwort nach Verlassen der Lernansicht verbucht wird.

Öffentlich dargestellte Banner-Videos haben keine Player-Bedienelemente, keinen Tastaturfokus und kein per Antippen erreichbares Medienmenü. Sie laufen stumm in einer Schleife, wenn sichtbar, und pausieren beim Verlassen der Ansicht oder bei verdeckter/inaktiver App. Die Bearbeitungsvorschau im Admin-Panel bleibt steuerbar. Browser-/Betriebssystembeschränkungen können die automatische Wiedergabe weiterhin verhindern; solche Videos werden nicht als angesehen gezählt.

Die eigene Banner-Sichtbarkeitsmessung nutzt seit dieser Version mindestens 50 Prozent Fläche für eine zusammenhängende Sekunde bei Bildern und zwei Sekunden tatsächliche Wiedergabe bei Videos. Bei Bildern mit mindestens 242.500 gerenderten Pixeln gilt die 30-Prozent-Schwelle. Puffern, fehlender Wiedergabefortschritt, Tab-/Fokusverlust, Dialoge und unzureichende Sichtbarkeit setzen die Zeit zurück. Intersection Observer V2 wird verwendet, soweit unterstützt; sonst helfen zusätzliche Stichproben der sichtbaren DOM-Fläche gegen Überdeckung. Je Banner/Platz/Seitenbesuch wird weiterhin höchstens einmal gezählt. Ereignis-ID, authentifizierte Nutzerzuordnung und das serverseitige Ratenlimit bleiben erhalten. Dies ist keine zertifizierte Google-/MRC-Messung und keine vollständige Bot- oder Betrugserkennung. Manipulierte Clients können eigene Messsignale fälschen; historische Zahlen wurden nach früheren Regeln erfasst.

Die Aufruftabelle ist nach Banner, Benutzername und tatsächlichem Platz filterbar, serverseitig nach Anzahl, letzter Sichtung oder Benutzername sortierbar und in Seiten zu 50 Einträgen aufgeteilt. Sie zeigt Medienvorschau, Spieler, Platz, Format, Anzahl und Zeit; Summen gelten für die gesamte gefilterte Auswahl. Die Tabelle hat eine feststehende Kopfzeile und kann auf kleinen Geräten intern horizontal gescrollt werden.

Nur Emoolio auf einem freigegebenen Gerät kann Accounts endgültig löschen: über „Alle Accounts → Löschen“ oder bei wartenden Anfragen. Ein Dialog nennt die Folgen und verlangt den exakten Benutzernamen. Der Besitzer ist serverseitig geschützt; normale Nutzer und delegierte Rollen dürfen keine Accounts löschen. Die Löschung entfernt Auth-Account und verknüpfte Cloud-Speicherstände, Profil, Rollenmitgliedschaft, Nutzungszeit sowie zugeordnete Banneraufrufdaten. Darum können die Gesamtzahlen nach Löschung sinken. Bereits heruntergeladene Offline-Kopien auf anderen Geräten lassen sich nicht aus der Ferne löschen. Eine erneute Registrierung mit demselben Namen wird als neues Konto behandelt; vorhandene Serverdaten werden nicht wiederhergestellt.

`backend/admin-tools.sql` ist angewendet. `backend/admin-tools-dry-run.sql` bestand auf der echten Datenbank einschließlich vollständig zurückgerollter Testlöschung: Besitzer-/Geräteschutz, Bestätigung, abhängige Daten, Abweisung eines gelöschten JWT-Nutzers, unberührter anderer Account sowie Filter, Sortierung, Summen, Seitennavigation und Schutz der Auswertung. Es wurden keine bestehenden echten Accounts gelöscht. Insgesamt bestehen 56 JavaScript-Tests, darunter kontinuierliche Bild-/Video-Sichtbarkeit, Unterbrechungen, keine Mehrfachzählung, Medien-Bedienelemente und Löschbestätigung. Ein echter iPad-/Safari-Test der neuen Oberfläche steht aus.

Referenz für die verwendeten Grundschwellen: https://support.google.com/displayvideo/answer/3214556?hl=en


## Diagramm: Banneraufrufe über die Zeit

Im Bereich **Admin-Panel → Banner → Aufrufe** zeigt ein interaktives Balkendiagramm die Aufrufe pro Stunde (24 Stunden) oder Tag (7, 30 bzw. 90 Tage). Banner-, Benutzername- und Platzfilter gelten auch für den Verlauf. Berühren, Mauszeiger oder Tastaturauswahl zeigt den genauen Wert und die Zeit. Zusätzlich stehen die Diagrammwerte als aufklappbare Tabelle zur Verfügung. Datum und Tagesgrenzen verwenden Europe/Berlin; Detailzeitangaben enthalten den UTC-Versatz für Sommer-/Winterzeit.

Die Gesamt-Kennzahlen und die Spielertabelle bleiben Gesamtwerte über den gespeicherten Zeitraum. Die Diagrammsumme gehört ausschließlich zum ausgewählten Zeitraum und den verfügbaren Zeitdaten. Laufende und unvollständig erfasste Intervalle werden gekennzeichnet. Fehlende frühere Historie ist `null`, keine erfundene Null. Gemessene Zeiträume ohne Ereignis zeigen tatsächlich null Aufrufe.

`backend/banner-timeline.sql` wurde angewendet. Ein privater Trigger aggregiert ausschließlich neu akzeptierte Ereignisse in stündliche Summen je Banner, Nutzer und Platz. Wiederholte Ereignis-IDs erhöhen den Verlauf nicht erneut. Bei der Einrichtung wurden vorhandene Ereignisse aus dem vollständig verfügbaren Teil des bisherigen Zwei-Tage-Fensters übernommen. Die so festgelegte Erfassungsgrenze wird im Diagramm angezeigt. Historische Gesamtzahlen lassen sich nicht weiter rückwirkend zeitlich verteilen.

Stündliche Summen werden bis zu 90 Tage vorgehalten; ältere Summen werden bei neuen Ereignissen bereinigt und in der Abfrage ausgeschlossen. Kontolöschungen entfernen auch die zugehörigen Zeitreihen. Tabellen sind privat und RLS-geschützt, direkte Zugriffe entzogen. Die Auswertungs-RPC verlangt das bestätigte Besitzergerät. Der Service Worker speichert nur die öffentlichen Diagramm-Dateien, keine Statistik-Antworten.

`backend/banner-timeline-dry-run.sql` bestand auf der echten Datenbank mit vollständig zurückgerollten Testdaten: Stunden-/Tagesaggregation, 24-/7-/90-Tage-Fenster, echte Null versus fehlende Daten, Duplikate, kombinierte Filter, laufende Intervalle, Aufbewahrung, Kontolöschung sowie Besitzer-/Geräte-/Anonym-Sperren. Insgesamt bestehen 61 JavaScript-Tests, einschließlich Diagrammachsen, Eingabeprüfung, Zeitraumwechsel, Filter und Abwehr verspäteter Antworten nach Abmeldung. Die echte Darstellung auf einem iPad/Safari steht weiterhin als Praxistest aus.

## Papierkorb für Boxen

Auf der Startseite öffnet „Papierkorb“ die gelöschten Boxen mit Kartenanzahl und Löschdatum. „Box löschen“ verschiebt die vollständige Box einschließlich Fächern, Motiven und Lernstand in den Papierkorb; „Wiederherstellen“ bringt sie zurück. Keine automatische Löschfrist und keine endgültige Löschaktion. Papierkorb-Boxen sind von Lernen, Boxsuche, Kartenzielen und Foto-Wiederaufnahme ausgeschlossen. Speicherung erfolgt als `deletedAt`/`trashId` innerhalb des vorhandenen accountgetrennten und revisionsgeschützten Boxen-Snapshots; keine neue Datenbankmigration nötig. Schreibfehler lassen den bisherigen Zustand erhalten. Der Papierkorb synchronisiert wie die übrigen Boxen nach erfolgreicher Cloud-Speicherung, offline zunächst lokal. Frühere endgültige Löschungen lassen sich damit nicht rückwirkend wiederherstellen. Konfliktimport übernimmt Papierkorbeinträge mit stabiler ID und importiert deren Karten nicht als aktive Box. 64 JavaScript-Tests bestehen, einschließlich Wiederherstellung, Speicherfehlern und Konfliktimport. Physischer iPad-Test steht aus.

## Quests, Erstversuch-Münzen und Tippmodus

Neuer Haupttab „Quests“, mit Home weiterhin in der Mitte der fünf Dockplätze (Shop, Quests, Home, Kosmetik, Tasten). Drei täglich um Mitternacht Europe/Berlin zurückgesetzte Aufgaben: 20 unterschiedliche Vokabelpaare richtig beantworten (10 Münzen), zehn unterschiedliche Paare direkt beim ersten Versuch richtig (10 Münzen), eine vollständige Runde mit mindestens 20 Karten abschließen (15 Münzen). Wiederholte Karten desselben Paars zählen pro Tag nur einmal. Fortschritt und abgeholte Belohnungen liegen im vorhandenen accountgetrennten Wallet-Snapshot, zusammen mit den Münzen; Belohnungen werden einmalig per Button abgeholt. Kein zusätzlicher Backendzugang oder Migration. Die vorhandene clientseitige Münzwirtschaft bleibt nicht gegen manipulierte Clients abgesichert.

Normale Antwortmünzen gibt es nur beim ersten richtigen Versuch eines Wortes innerhalb der laufenden Runde; nach einem Fehler folgt weiterhin Wiederholung bis richtig, ohne Münze oder Hochstufung. Die Abschlussanzeige zeigt die tatsächlich gespeicherten Antwortmünzen. Vor dem Start jeder Box-/Fachrunde kann man Karteikarten oder „Antwort eintippen“ wählen. Tippen vergleicht die deutsche Rückseite bis zum ersten Komma (NFKC, Leerzeichen und Groß-/Kleinschreibung normalisiert, sonst exakt). Fehler zeigen die erwartete Kurzantwort und „Weiter“; die Karte kommt danach erneut. Wischen/Umdrehen und manuelles Richtig-Bewerten sind im Tippmodus gesperrt. Die Formularzeile teilt das bisherige Hinweisfeld; die virtuelle Tastatur wird über visualViewport berücksichtigt. Physisches iPad/Safari-Layout noch nicht geprüft. 71 JavaScript-Tests prüfen unter anderem Mitternacht/Sommerzeit, einmalige Belohnung, Fehlerwiederholung, Erstversuch-Münzen und Tippablauf.

## Tagesrangliste bei Quests

Unter den täglichen Aufgaben steht die Top-50-Rangliste einschließlich des eigenen Platzes auch außerhalb dieser Liste. Gewertet werden heute erfüllte Aufgaben, nicht Münzen oder abgeholte Belohnungen (0–3); gleiche Punktzahl teilt denselben Platz. Tagesgrenze Europe/Berlin. Teilnahme standardmäßig aus: ein Checkbox-Schalter speichert `questRanking` im eigenen Wallet; nur explizit teilnehmende freigegebene Accounts werden ausgegeben. Kein Passwort, Account-ID, Karteninhalt, Münzstand oder Nutzungszeit in der Ranglisten-Antwort. Vergangene Tagesfortschritte zählen null. Die Auswertung nutzt ausschließlich den zuletzt synchronisierten Snapshot und kann wie die vorhandenen clientseitigen Quests durch manipulierte Clients beeinflusst werden. Sie ist keine gegen Betrug abgesicherte Wettbewerbswertung. Aktualisieren synchronisiert zuerst den eigenen Speicherstand; bei Konflikt oder Offline-Modus keine Auswertung. Abmelden entfernt angezeigte Ranglistendaten und verwirft verspätete Antworten.

`backend/quest-ranking.sql` ist angewendet. Der neue RPC prüft `require_approved`, einschließlich Besitzer-Geräteprüfung. Direkte Tabellenrechte bleiben entzogen; anonyme, wartende oder gesperrte Nutzer haben keinen Zugriff. `backend/quest-ranking-dry-run.sql` bestand mit vollständig zurückgerollten Testdaten: Teilnahme/Ausschluss, eigener Rang, erlaubte Felder, Datum, ungültige Wallets sowie direkte Tabellen-/Anonym-/Wartend-Sperren. 73 JavaScript-Tests bestehen. Der Dock-Tab „Tasten“ ist entfernt; die Tastenbelegungen bleiben über das Zahnrad oben verfügbar. Home bleibt im mittleren Dockplatz.

## Wochenliga mit Podest (ersetzt die Tagesrangliste)

Quests geben zusätzlich 10 (20 Wörter), 15 (10 Erstversuche) und 25 (volle Runde) Liga-Punkte. Daily-Quests und deren normale Münzen bleiben täglich; die Liga summiert Montag bis Sonntag in Europe/Berlin. Wochenwechsel montags 00:00 inklusive Sommerzeit. Punkte stehen in einer privaten Tabelle, eindeutig je Nutzer/Datum/Quest, und gehen beim täglichen Wallet-Reset nicht verloren. Der Server übernimmt nur fertig synchronisierte Fortschritte des aktuellen Server-Tages bei aktiver Teilnahme; alte/offline erst an Folgetagen eingehende Fortschritte werden nicht rückdatiert. Bei Einrichtung wird der vorhandene heutige Fortschritt übernommen, frühere Tage können nicht rekonstruiert werden. Liga-Teilnahme bleibt freiwillig. Sichtbare Werte: Benutzername, Wochenpunkte, Platz. Beim Gleichstand zählt der frühere Zeitpunkt des letzten Punkts, dann Benutzername/ID als stabiler interner Tie-Break. Das Podest zeigt Silber/Gold/Bronze; freie Plätze bleiben als solche markiert.

Die ersten drei mit positiven Punkten erhalten 150/100/50 Münzen. Abgeschlossene Wochen werden beim nächsten autorisierten Liga-Aufruf atomar und einmalig ausgewertet (Advisory Lock und eindeutige Wochentabelle). Gewertet werden zu diesem Zeitpunkt freigegebene, weiterhin teilnehmende Konten. Kein separater Cron nötig: der Wochenfilter wechselt sofort, die Preisauswertung erfolgt beim nächsten Online-Aufruf. Prämien bleiben bis zum Abholen gespeichert. „Wochenbelohnung abholen“ schreibt nur den eigenen Wallet mit Revisionsprüfung und Zeilensperre; Markierung und Münzen sind eine Transaktion. Wiederholte Aufrufe zahlen nicht erneut. Vergangene Preise bleiben beim neuen Wochenstart verfügbar. Account-Löschung entfernt zugehörige Punkte/Preise per FK-Cascade. Die Quest-Erfüllung basiert weiterhin auf dem Client-Snapshot; es ist keine gegen manipulierte Lernmeldungen abgesicherte Wettbewerbswertung.

`backend/quest-weekly.sql` ist angewendet (nach quest-ranking.sql; nicht erneut ausführen). Neue Tabellen sind privat und RLS-geschützt; alle Hilfsfunktionen ohne öffentliche Ausführungsrechte. Ranking und Abholen verlangen `require_approved`, einschließlich Besitzer-Geräteprüfung. `backend/quest-weekly-dry-run.sql` bestand auf der realen DB mit vollständigem Rollback: gewichtete Punkte, einmal je Tag, Wochenfilter, Opt-out, deterministische Sieger, Preisstufen, einmaliges Abholen, Revisionen, andere Wallets unverändert sowie Anonym-/Wartend-/Tabellenzugriffssperren. 77 JavaScript-Tests bestehen, einschließlich Podest, Punktwerte und Wallet-Installation nach Prämienabholung. Ein echter iPad-/Safari-Darstellungstest steht aus.

## Quest-Menüdesign

Der Quest-Bereich hat getrennte, per Tastatur bedienbare Ansichten „Tägliche Aufgaben“ und „Wochenliga“. Ein Themenfarbiger Kopf zeigt den heutigen Abschlussring (0–3). Missionen verwenden selbst gezeichnete SVG-Symbole, klare Fortschrittsbalken sowie getrennte Punkte-/Münzanzeigen; abholbereite Aufgaben werden hervorgehoben. Die Liga besitzt ein ausgeprägteres Gold-/Silber-/Bronzepodest, kompakte Ranglisten und einklappbare Regeln. Auf Handys wechseln die Aufgabenkarten auf ein kompaktes Raster. Animationen beachten reduzierte Bewegung. Backend, Punkte und Prämien unverändert. 78 JavaScript-Tests bestehen; ein echter iPad-/Safari-Sichttest steht weiter aus.
