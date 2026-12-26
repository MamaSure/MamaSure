# MamaSure | HL7 Edition
**HL7 Break the Code – Fall 2026 credential demonstration**

A patient-facing, bilingual maternal health record and patient-controlled sharing prototype. This is a training application using fictional records only; it is not intended for clinical care.

## Launch instructions

1. Open the deployed application: **[MamaSure HL7 Edition](https://mamasure.github.io/MamaSure/)**.
2. Choose **Connect an external health record** and then **Continue to the test health system**.
3. The SMART Health IT R4 sandbox uses **standalone patient launch** (simulator option 3). Select the fictional patient **Elvira Pacheco** (or Francine Veum). Enter a fictional test password only and select **Login**. The test launcher supplies the configuration; no client secret, API key or registration is required for this demo.
4. Select **Approve** on the sandbox authorization screen. The browser returns to the app's `index.html`. After the record loads, check that the selected patient is displayed, the source is SMART Health IT sandbox, and the record categories contain retrieved data. If the sandbox is unavailable, the app reports a limitation rather than inventing data.
5. Open a record category, then navigate to **Share & history**. Select English or French as the document language, choose **Share my International Patient Summary** or **Share health information**, and inspect the preview. Download the PDF or the FHIR JSON.
6. On the deployed site, select **Protected sharing (MamaSure demo server)**, set a fictional passcode (at least six characters) and expiry, review the exact document, confirm that its data is fictional, and choose **Create link and QR code**. Open **Open recipient view** or scan the QR with a phone; enter the passcode separately. Use **Revoke link** in the session history to block future retrieval. The separate course public demo server remains optional for the training viewer, with explicitly unverified controls.

**Local sample:** select **Explore a sample record** to see the fictional Amina Demo maternal record. This path requires no OAuth and does not substitute for the SMART launch in step 2. In **Sources & review**, load the supplied fictional second source, compare related entries and record a dated clarification.

**Optional local test:** clone or download this repository, install Node.js 22 or newer, open a terminal in the repository root and run `node server.mjs`. Open http://127.0.0.1:8000/. This also enables the protected **local demonstration** of the sharing server and receiver on the same device. GitHub Pages is static and cannot run the Node server. No real health or login data should be entered.

## Requirement 1: Working app and clear purpose

MamaSure HL7 Edition is intended for women reviewing and sharing maternal health information when care is received across settings. Patients often have to repeat health histories or lack access to a readable record when changing providers. This application demonstrates a navigable maternal record, source-aware review and selective sharing.

Beyond the supplied SMART patient starter, MamaSure provides a bilingual interface, a fictional maternal record, dedicated pregnancy overview/history and clinical categories, dated source labels, a fictional second-source comparison and patient clarification workflow, document language selection, a readable PDF and structured FHIR JSON, and a distinct IPS and selected-information sharing workflow. The clarification is not a new clinical diagnosis, a verified reconciliation or an EHR update.

## Requirement 2: FHIR data retrieval and use

The application uses the SMART Health IT **FHIR R4** sandbox. In [js/record.mjs](js/record.mjs), `loadSummary(client)` reads `client.patient.id` and requests the Patient using `client.patient.read()`. It then requests Condition, AllergyIntolerance, MedicationRequest, Immunization and Observation using patient-filtered searches, e.g. `Observation?patient=<patient-id>&_count=20`, with the client's pagination behavior. The code checks the selected Patient and the subject/patient references of returned resources. A mismatch is rejected. The response is used for categories, dated source information, maternal history where recorded, and document generation. It does not infer current pregnancy from age or FHIR sex/gender.

[js/app.mjs](js/app.mjs) calls `loadSummary(client)` after authorization and uses the result to display the patient record. [js/document.mjs](js/document.mjs) assembles a selected snapshot into a FHIR document Bundle with Composition first, Patient and related clinical resources and Provenance. The original source is not overwritten.

## Requirement 3: SMART on FHIR workflow and settings

Actual launch code: [js/launch.mjs](js/launch.mjs); actual return and retrieval: [js/app.mjs](js/app.mjs) and [js/record.mjs](js/record.mjs). The application uses the SMART JavaScript client, fhirclient 3.0.1.

| Component | Implementation and purpose |
|---|---|
| Launch type | Standalone patient launch; option 3 in `smartLaunchOptions()`. The user starts from MamaSure, then chooses a synthetic patient on the external test launcher. |
| FHIR server base URL (iss) | `sandboxIssuer()` constructs the public SMART Health IT R4 simulated FHIR endpoint at `https://launch.smarthealthit.org/v/r4/sim/…/fhir`. The SMART client uses the issuer to discover authorization configuration and obtain the FHIR service endpoints. |
| Client ID | `my_web_app` identifies the public sandbox client. It is neither a secret nor an access token. |
| Scopes | `launch/patient` requests selected patient context; `openid` and `fhirUser` request identity context. `patient/Patient.read` reads the patient; `patient/Condition.read` conditions; `patient/AllergyIntolerance.read` allergies; `patient/MedicationRequest.read` prescriptions; `patient/Immunization.read` vaccines; `patient/Observation.read` observations and results. These are read permissions, not write permissions. The server determines which scopes are granted; an unavailable request is reported. |
| Redirect URI | `index.html`, resolved relative to the app location. For the deployed site this is `https://mamasure.github.io/MamaSure/index.html`. The authorization server must accept the actual redirect URI for the client. |
| Starting authorization | `FHIR.oauth2.authorize(authorizationSettings())` initiates discovery/redirection; the sandbox handles patient selection, sign-in and consent. |
| Completing authorization | `FHIR.oauth2.ready()` in `trySmart()` completes the return using the authorization code/token exchange handled by the SDK, and returns an authorized client. `loadSummary(client)` uses the client for patient-scoped FHIR requests. |

Sequence: app → issuer/configuration discovery → authorization endpoint → test user sign-in and consent → redirect with authorization code → SDK exchanges code at token endpoint → authorized client with patient context → FHIR requests → record display. OAuth access tokens are distinct from SMART Health Link encryption keys and link management tokens.

## Requirement 4: Accurate and understandable information

Records are organized by category and display source, date and recorded status. Missing/unavailable information is not evidence of absence, including allergies or active conditions. A past pregnancy is not treated as present pregnancy. Source values, dates and coded identifiers are retained; rounded readable values, where used, are marked as approximate. Known French labels are translated for human readability, with source wording preserved; unmapped terms may remain in their source language. No unverified translation is guessed. The document is a preliminary, software-assembled summary rather than a clinically reviewed record.

## Requirement 5: Responsible development

Only synthetic records and the course sandbox are used. The browser SDK handles the OAuth exchange and session state. The source contains no real passwords, access tokens, client secrets or active sharing links. The public client identifier and simulator options are not credentials. Do not display or publish tokens, passwords, active link/QR contents or real data. Local clarification and share history are session-only. There is no production identity matching, clinical review, EHR write-back, health advice, or production security certification. The public course sharing service does not have verified passcode, enforced expiration or revocation in this implementation; use fictional data only. The independent recipient viewer controls its own language, display and PDF export; use the MamaSure native PDF for a paginated readable output.

In development, 78 automated tests passed, and direct Windows/Android demonstrations exercised the SMART launch, document export, and external viewer retrieval. The previous Amina demonstration IPS fixtures passed an official terminology-enabled validator run (FHIR R4 / IPS 2.0.1; zero errors and warnings for those exact instances). The full Elvira replay's terminology-enabled run did not complete; offline validation reported unresolved IPS slicing errors and warnings. No app-wide or record-wide IPS conformity is claimed.

## Requirement 6: Kill the Clipboard

A patient can prepare the whole IPS-style summary or select individual clinical entries, review exactly what will be shared, and download a readable PDF or structured FHIR JSON. The browser encrypts the approved document snapshot (AES-256-GCM compact JWE). The SMART Health Link contains the manifest location and decryption key, and the QR encodes the viewer URL rather than the clinical record itself. The recipient can open the course viewer and inspect the selected document. This demonstrates reducing repeated manual intake by sharing existing structured health information; it does not automatically integrate the information into a provider's EHR.

The default protected online mode connects GitHub Pages to a separate HTTPS Node.js demonstration API, configured in [js/hosting.mjs](js/hosting.mjs). It enforces a mandatory passcode, link expiry, a five-attempt limit and revocation using a separate management token. Browser encryption keeps the document decryption key out of the API. The same three principal controls are available in the loopback demonstration. The optional course public demo service has unverified access controls. Previously downloaded copies cannot be recalled. The hosted server stores volatile encrypted data; free hosting may sleep or restart, and links and management access are not durable. Origin checks are not user authentication. Only synthetic data may be used. Production security, clinical verification and comprehensive terminology validation remain future work. The 14 adapter/backend regression tests passed, and direct HTTPS tests using both fictional sharing modes verified CORS response headers, passcode enforcement, exact decrypted JSON, management-token enforcement, revocation and expiration. A browser/phone test of the published update is still required.

## Acknowledgments and standards

MamaSure was conceptualized and developed by Doreen Vigan-Medji as part of a broader maternal health initiative.

The HL7 Edition was developed during the HL7 Break the Code program, building upon the starter code provided by William Laolagi, with AI-assisted design and development.

The starter history and third-party notices are retained ([QR library](js/vendor/qr/LICENSE.txt), [PDF library](js/vendor/pdf/LICENSES.txt)). This training submission does not assign a blanket license to the project or third-party starter material.

- [FHIR R4](https://hl7.org/fhir/R4/)
- [SMART App Launch](https://hl7.org/fhir/smart-app-launch/)
- [SMART JavaScript client](https://docs.smarthealthit.org/client-js/)
- [International Patient Summary](https://hl7.org/fhir/uv/ips/)
- [SMART Health Links](https://hl7.org/fhir/uv/smart-health-cards-and-links/links-specification.html)
