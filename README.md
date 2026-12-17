# FLIP

[Vokabel-App öffnen](https://pascalruddat17-byte.github.io/FLIP/)

## Accounts

Anmelden mit Benutzername und Passwort, ohne persönliches E-Mail-Konto. Neue Accounts warten auf Freigabe durch **Emoolio**. Danach lassen sie sich auf weiteren Geräten benutzen. Boxen, Karten, Lernstand, Streak, Münzen, Kosmetik, Entwürfe und Tastenbelegungen werden im Konto gespeichert.

Beim ersten Anmelden eines neuen Kontos wird der lokale Stand übernommen. Bei bestehenden Cloud-Konten können lokale Karten zusätzlich importiert werden. Bei gleichzeitigen Änderungen auf mehreren Geräten verhindert eine Revisionsprüfung stilles Überschreiben; beim Zusammenführen bleiben Cloud-Münzen und Cloud-Fortschritt erhalten.

**Admin:** Emoolio ist privat als einziger Besitzer provisioniert. Auf dem gewünschten Hauptgerät anmelden und einmalig „Diesen Browser als Admin-Gerät verwenden“ auswählen. Danach können andere Browser die Bindung nicht ersetzen. Debug und Account-Freigaben werden serverseitig auf diesen Browser beschränkt. Zugangsdaten und das lokale Gerätegeheimnis werden niemals als Spielstand synchronisiert. Die Gerätebindung gilt für das Browserprofil; Löschen der Browserdaten erfordert Wiederherstellung über die Datenbankverwaltung.

Das Admin-Panel zeigt offene Account-Anfragen. Bei aktivem Admin-Browser wird ihre Zahl alle 30 Sekunden aktualisiert. Es werden keine E-Mails oder Hintergrund-Push-Nachrichten versendet.

## Technischer Stand

- Supabase-Projekt: FLIP; Region Irland; Auth-Anmeldung mit Passwort, öffentliche Registrierung aktiviert, E-Mail-Bestätigung ausgeschaltet.
- `account-config.js` enthält ausschließlich die öffentliche Projekt-URL und den Publishable-Key. Keine privaten Server-Schlüssel oder Passwörter.
- Datenbanktabellen sind durch RLS und entzogene direkte Tabellenrechte geschützt. Autorisierte RPCs prüfen Nutzer-ID, Freigabe und bei Admin-Aktionen zusätzlich die Browserbindung.
- Migration: `backend/schema.sql`, danach `backend/bind-admin-device.sql` sowie `backend/account-directory.sql` und `backend/operators.sql`. Auf dem bestehenden FLIP-Projekt sind alle bereits angewendet; nicht erneut ausführen.
- Besitzer wird ausschließlich privat in `flip_private.admin` provisioniert, niemals anhand eines vom Browser gesendeten Namens oder des ersten öffentlichen Signups.
- Intern werden technische Adressen wie `name@accounts.flip-app.invalid` verwendet. Nutzer geben nur ihren Benutzernamen ein. E-Mail-basierte Passwortwiederherstellung steht deshalb nicht zur Verfügung.
- Die Münzwirtschaft ist eine clientseitige Lernfunktion. Sie ist kein gegen Manipulation abgesichertes Bezahlsystem. Der Debug-Bonus wird ausschließlich vom Server nach Admin-Prüfung vergeben.

## Prüfung

`node --test tests/*.test.cjs`

20 Tests prüfen Speicherseparation, Migration und Deduplizierung, Ausschluss von Zugangsdaten aus Snapshots, Freigabe-Sperren und Admin-Sperren. Zusätzlich wurde `backend/access-tests.sql` auf der echten Datenbank ausgeführt: wartende Nutzer gesperrt; Daten zwischen Konten getrennt; veraltete Revisionen abgelehnt; anonyme Zugriffe gesperrt; Admin-Bindung nur einmal durch den Besitzer möglich; Debug-Münzen nur mit gültigem Gerät. Alle Testdaten wurden per Transaktions-Rollback verworfen.

Das vollständige Quellpaket liegt zusätzlich in `FLIP_Accounts_Vorbereitung.zip`.

## Admin-Accountübersicht und Nutzungszeit

Im Admin-Panel zeigt „Alle Accounts“ alle Nutzer mit einer erfolgreichen Anmeldung. Suche nach Benutzername ohne Beachtung der Großschreibung, 50 Einträge pro Seite. Angezeigt werden ausschließlich Benutzername, ungefähre aktive Nutzungszeit und letzte Anmeldung; keine E-Mails, Kennwörter, Passworthashes oder internen IDs. Die Freigabe-Anfragen bleiben in einem separaten Tab.

Die aktive Zeit beginnt mit dieser Version bei null. Sie wird serverseitig anhand von Aktivitätsmeldungen ermittelt: sichtbare, fokussierte App; Pause nach einer Minute ohne Eingabe; Zeitlücken über 45 Sekunden zählen nicht nachträglich. Verbindungsabbrüche können die Zeitmessung verkürzen. Mehrere Tabs/Geräte werden pro Nutzer über eine gesperrte Datenbankzeile zusammengeführt. Diese ungefähre Zeit ist eine Nutzungsübersicht, keine präzise Arbeitszeiterfassung. Die App informiert Nutzer bei der Anmeldung und im Accountmenü über die Erfassung und Sichtbarkeit für Admin und Operatoren.

`backend/directory-tests.sql` wurde auf der echten Datenbank ausgeführt und bestand: Zugriffssperren, aktive Zeit, lange inaktive Lücken, Admin-Gerät, Suche, ausgeschlossene Zugangsdaten, Anmeldefilter und Seitennavigation. Sämtliche Teständerungen wurden zurückgerollt.

## Operatoren

Emoolio kann in „Admin-Panel → Alle Accounts“ freigegebene Nutzer über „Zum Operator“ berechtigen und über „Operator entziehen“ wieder zurückstufen. Operatoren erhalten im Accountmenü „Spielerübersicht“ mit Benutzernamensuche, Rollenanzeige, letzter Anmeldung und aktiver Nutzungszeit. Dieser Bereich ist ausschließlich lesend: keine Rollenvergabe, Account-Freigaben, Debug-Münzen oder Änderungen an anderen Konten. Eigene Vokabeln lernen bleibt normal möglich.

Rollen werden serverseitig in einer geschützten Tabelle verwaltet; selbst gesetzte Metadaten oder sichtbare Buttons verleihen keine Rechte. Entziehen sperrt den nächsten Listenabruf sofort. Der Menüeintrag aktualisiert sich beim erneuten Fokussieren oder Neuladen der Website.

`backend/operators-tests.sql` wurde in der echten Datenbank ausgeführt und bestand: nur Besitzer darf vergeben/entziehen; Operator darf lesen, keine Rollen ändern, niemanden freigeben, keinen Debug-Bonus vergeben und keine Zugangsdaten abrufen; zurückgestufter Operator und anonyme Nutzer erhalten keinen Zugriff. Alle Teständerungen wurden zurückgerollt.
