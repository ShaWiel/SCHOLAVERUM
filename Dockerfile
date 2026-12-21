FROM node:22-alpine

RUN apk add --no-cache unzip patch
WORKDIR /app

COPY SCHOLARK_V22_Deploy.zip /tmp/scholark.zip
COPY scholark_v23_patch.gz.b64 /tmp/scholark_v23_patch.gz.b64
COPY scholark_v23_education.gz.b64 /tmp/scholark_v23_education.gz.b64
COPY server-key-shim.mjs /app/server-key-shim.mjs
COPY studio-ai-route.mjs /app/studio-ai-route.mjs
COPY studio-media-route.mjs /app/studio-media-route.mjs
COPY studio-export-route.mjs /app/studio-export-route.mjs
COPY studio-reference-route.mjs /app/studio-reference-route.mjs
COPY studio-research-route.mjs /app/studio-research-route.mjs
COPY studio-public-page-route.mjs /app/studio-public-page-route.mjs
COPY studio-public-artifact-route.mjs /app/studio-public-artifact-route.mjs
COPY scholark-learning-route.mjs /app/scholark-learning-route.mjs
COPY scholark-school-resilience.mjs /app/scholark-school-resilience.mjs
COPY scholark-school-route.mjs /app/scholark-school-route.mjs
COPY scholark-school-strict.mjs /app/scholark-school-strict.mjs
COPY scholark-api-guard.mjs /app/scholark-api-guard.mjs
COPY scholark-security-foundation.mjs /app/scholark-security-foundation.mjs
COPY scholark-gemini-primary.mjs /app/scholark-gemini-primary.mjs
COPY scholark-billing-route.mjs /app/scholark-billing-route.mjs
COPY scholark-launch-route.mjs /app/scholark-launch-route.mjs
COPY scholark-prepaint-head.html /tmp/scholark-prepaint-head.html
COPY scholark-runtime-loader.js /tmp/scholark-runtime-loader.js
COPY scholark-v124-editorial-home.js /tmp/scholark-v124-editorial-home.js
COPY scholaverum-planet-crest-r300.webp.b64 /tmp/scholaverum-planet-crest-r300.webp.b64
COPY scholark-v124-editorial-home.css /tmp/scholark-v124-editorial-home.css
COPY scholark-v125-guided-tour.js /tmp/scholark-v125-guided-tour.js
COPY scholark-v126-workspace-integrity.js /tmp/scholark-v126-workspace-integrity.js
COPY scholark-v126-workspace-integrity.css /tmp/scholark-v126-workspace-integrity.css
COPY scholark-v105-school-vwo.js /tmp/scholark-v105-school-vwo.js
COPY scholark-v106-workspace-power-tools.js /tmp/scholark-v106-workspace-power-tools.js
COPY scholark-v107-general-ai.js /tmp/scholark-v107-general-ai.js
COPY scholark-v108-workspace-upgrade.js /tmp/scholark-v108-workspace-upgrade.js
COPY scholark-v109-home-owner.js /tmp/scholark-v109-home-owner.js
COPY scholark-v110-workspace-core.js /tmp/scholark-v110-workspace-core.js
COPY scholark-v111-workspace-experience.js /tmp/scholark-v111-workspace-experience.js
COPY scholark-v112-workspace-visual-system.js /tmp/scholark-v112-workspace-visual-system.js
COPY scholark-v113-foundation-hardening.js /tmp/scholark-v113-foundation-hardening.js
COPY scholark-v114-workspace-orchestrator.js /tmp/scholark-v114-workspace-orchestrator.js
COPY scholark-v115-billing.js /tmp/scholark-v115-billing.js
COPY scholark-v116-launch-foundation.js /tmp/scholark-v116-launch-foundation.js
COPY scholark-v117-credit-store.js /tmp/scholark-v117-credit-store.js
COPY scholark-v118-account-security.js /tmp/scholark-v118-account-security.js
COPY scholark-v119-foundation-polish.js /tmp/scholark-v119-foundation-polish.js
COPY scholark-v120-experience-controls.js /tmp/scholark-v120-experience-controls.js
COPY scholark-v121-notifications.js /tmp/scholark-v121-notifications.js
COPY scholark-v122-connect.js /tmp/scholark-v122-connect.js
COPY scholark-sw.js /app/scholark-sw.js
# Dedicated small-format push icons: preserve the full-size official branding elsewhere.
COPY scholaverum-notification-icon-192.png /app/scholaverum-notification-icon-192.png
COPY scholaverum-notification-icon-192-v2.png /app/scholaverum-notification-icon-192-v2.png
COPY scholaverum-notification-icon-512-safe.png /app/scholaverum-notification-icon-512-safe.png
COPY scholaverum-notification-icon-512-maskable.png /app/scholaverum-notification-icon-512-maskable.png
COPY scholaverum-notification-badge-96.png /app/scholaverum-notification-badge-96.png
COPY scholaverum-notification-badge-96-v2.png /app/scholaverum-notification-badge-96-v2.png
COPY scholark.webmanifest /app/scholark.webmanifest
COPY scholaverum-logo.webp /tmp/scholaverum-logo.webp
COPY scholaverum-icon-512.webp /tmp/scholaverum-icon-512.webp
COPY scholaverum-logo-compat.png /tmp/scholaverum-logo-compat.png
COPY scholaverum-logo-r246.png /tmp/scholaverum-logo-r246.png
COPY scholaverum-official-logo-r290.webp /tmp/scholaverum-official-logo-r290.webp
COPY scholaverum-official-icon-r290.png /tmp/scholaverum-official-icon-r290.png
COPY scholaverum-orbital-emblem-r288.svg /tmp/scholaverum-orbital-emblem-r288.svg
COPY scholaverum-icon-512.png /tmp/scholaverum-icon-512.png

# Active runtime only. Older workspace routers and the retired V97 coordinator are intentionally not loaded.
COPY scholark-v29-home-overlay.js \
     scholark-v30-native-home-autodemo.js \
     scholark-v36-workspace-i18n.js \
     scholark-v41-home-pricing-dashboard.js \
     scholark-v42-route-guard.js \
     scholark-v43-studio-workspace.js \
     scholark-v45-studio-generation-brief.js \
     scholark-v50-school-finder.js \
     scholark-v51-workspace-shell.js \
     scholark-v52-workspace-qa.js \
     scholark-v53-dashboard-bootstrap.js \
     scholark-v55-home-topbar-workspace-entry.js \
     scholark-v56-sidebar-cleanup.js \
     scholark-v57-presentation-deck.js \
     scholark-v58-studio-artifact-suite.js \
     scholark-v59-studio-ai-engine.js \
     scholark-v60-presentation-ready.js \
     scholark-v61-free-provider-messaging.js \
     scholark-v62-learning-ai.js \
     scholark-v63-presentation-visuals.js \
     scholark-v64-projects.js \
     scholark-v65-book-studio.js \
     scholark-v66-presentation-ai-tools.js \
     scholark-v67-professional-exports.js \
     scholark-v68-slide-block-editor.js \
     scholark-v69-reference-reader.js \
     scholark-v70-social-graphic-media.js \
     scholark-v71-research-agent.js \
     scholark-v72-cloud-projects.js \
     scholark-v73-web-publishing.js \
     scholark-v74-presenter-pro.js \
     scholark-v75-document-pro.js \
     scholark-v76-graphic-canvas.js \
     scholark-v77-webpage-pro.js \
     scholark-v78-artifact-sharing.js \
     scholark-v79-collaboration.js \
     scholark-v80-workspace-cloud.js \
     scholark-v81-stability-foundation.js \
     scholark-v82-tutor-cloud.js \
     scholark-v83-study-ahead-cloud.js \
     scholark-v84-profile-cloud.js \
     scholark-v85-credits-hud.js \
     scholark-v86-file-intelligence.js \
     scholark-v87-exam-mastery.js \
     scholark-v88-learning-engine.js \
     scholark-v89-account-settings.js \
     scholark-v90-i18n-engine.js \
     scholark-v91-workspace-polish.js \
     scholark-v92-foundation-health.js \
     scholark-v93-language-learner.js \
     scholark-v94-performance-foundation.js \
     scholark-v95-experience-polish.js \
     scholark-v96-country-education.js \
     scholark-v98-brand-migration.js \
     scholark-v99-home-foundation.js \
     scholark-v101-core-foundation.js \
     scholark-v102-language-quiz.js \
     scholark-v103-language-next-lesson.js \
     scholark-v104-school-filter-guard.js \
     /tmp/

RUN for f in /tmp/scholark-v*.js /tmp/scholark-runtime-loader.js; do node --check "$f" || exit 1; done \
    && unzip /tmp/scholark.zip -d /app \
    && base64 -d /tmp/scholaverum-planet-crest-r300.webp.b64 > /app/scholaverum-planet-crest-r300.webp \
    && rm -f /app/scholaverum-logo.webp /app/scholaverum-logo.png /app/scholark-logo.png /app/scholaverum-icon-512.webp \
    && cp /tmp/scholaverum-official-icon-r290.png /app/scholaverum-icon-512-r242.png \
    && cp /tmp/scholaverum-official-icon-r290.png /app/scholaverum-icon-512.png \
    && cp /tmp/scholaverum-logo-r246.png /app/scholaverum-logo-r246.png \
    && cp /tmp/scholaverum-official-logo-r290.webp /app/scholaverum-official-logo-r290.webp \
    && cp /tmp/scholaverum-official-icon-r290.png /app/scholaverum-official-icon-r290.png \
    && cp /tmp/scholaverum-official-icon-r290.png /app/scholaverum-logo.png \
    && cp /tmp/scholaverum-official-icon-r290.png /app/scholark-logo.png \
    && cp /tmp/scholaverum-orbital-emblem-r288.svg /app/scholaverum-orbital-emblem-r288.svg \
    && base64 -d /tmp/scholark_v23_patch.gz.b64 | gunzip > /tmp/scholark_v23.patch \
    && patch -p1 -d /app < /tmp/scholark_v23.patch \
    && base64 -d /tmp/scholark_v23_education.gz.b64 | gunzip > /app/education-expansion.js \
    && node -e 'const fs=require("fs"),p="/app/i18n.js";let s=fs.readFileSync(p,"utf8");const re=/function\s+translateNode\s*\(([^)]*)\)\s*\{/;if(!re.test(s))throw new Error("legacy translateNode not found");s=s.replace(re,(m,args)=>{const first=(args.split(",")[0]||"").trim()||"node";return `function translateNode(${args}){/* SCHOLARK_MODERN_WORKSPACE_I18N */if(document.body?.classList?.contains("v51-workspace"))return;const __schLegacyNode=${first};if(__schLegacyNode?.closest?.("#v55-topbar")||__schLegacyNode?.parentElement?.closest?.("#v55-topbar"))return;`});fs.writeFileSync(p,s)' \
    && grep -q 'SCHOLARK_MODERN_WORKSPACE_I18N' /app/i18n.js \
    && find /app -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.html' -o -name '*.json' -o -name '*.css' -o -name '*.md' \) -exec sed -i 's#http://localhost:3000#https://scholark-app-shawiel.onrender.com#g; s#https://studentos-360-shawiel-7vsm.onrender.com#https://scholark-app-shawiel.onrender.com#g; s#studentos-360-shawiel-7vsm.onrender.com#scholark-app-shawiel.onrender.com#g; s#StudentOS 360#SCHOLAVERUM#g; s#StudentOS#SCHOLAVERUM#g; s#Student OS 360#SCHOLAVERUM#g; s#Student OS#SCHOLAVERUM#g; s#\<SCHOLARK\>#SCHOLAVERUM#g; s#/scholaverum-logo-r241\.png#/scholaverum-official-logo-r290.webp#g; s#/scholaverum-logo-r242\.png#/scholaverum-official-logo-r290.webp#g; s#/scholaverum-logo-r243\.png#/scholaverum-official-logo-r290.webp#g; s#/scholaverum-logo-r244\.webp#/scholaverum-official-logo-r290.webp#g; s#/scholaverum-logo-r244\.png#/scholaverum-official-logo-r290.webp#g; s#/scholaverum-logo-r245\.png#/scholaverum-official-logo-r290.webp#g; s#/scholaverum-logo\.png#/scholaverum-official-logo-r290.webp#g; s#/scholark-logo\.png#/scholaverum-official-logo-r290.webp#g; s#/scholaverum-logo\.webp#/scholaverum-official-logo-r290.webp#g; s#/scholaverum-icon-512\.webp#/scholaverum-official-icon-r290.png#g; s#/scholaverum-icon-512\.png#/scholaverum-official-icon-r290.png#g' {} + \
    && find /app -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.html' -o -name '*.json' -o -name '*.css' \) ! -name 'scholark-v124-editorial-home.js' -exec sed -i 's#/scholaverum-logo-r246\.png#/scholaverum-official-logo-r290.webp#g' {} + \
    && find /app -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.html' -o -name '*.json' \) -exec sed -i 's#14\.99#__SCHOLARK_PRO_PRICE__#g; s#9\.99#14.99#g; s#__SCHOLARK_PRO_PRICE__#19.99#g' {} + \
    && find /app -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.html' -o -name '*.json' \) -exec sed -i 's#For learners and students who create more often\.#Billed Monthly. Cancel anytime#g; s#For intensive use and maximum AI quality\.#Billed Monthly. Cancel anytime#g; s#7 days free, then $14.99/month\. Cancel anytime\.#Billed Monthly. Cancel anytime#g; s#7 days free, then $19.99/month\. Cancel anytime\.#Billed Monthly. Cancel anytime#g; s#Start Plus free trial#Choose Plus#g; s#Start Pro free trial#Choose Pro#g; s#Start 7-day Plus trial#Choose Plus#g; s#Start 7-day Pro trial#Choose Pro#g' {} + \
    && find /app -type f -name '*.html' -exec sh -c 'snippet=$(sed "s/[&~\\\\]/\\\\&/g" /tmp/scholark-prepaint-head.html); sed -i "s~</head>~$snippet</head>~" "$1"' sh {} \; \
    && find /app -type f -name '*.html' -exec sh -c 'dir=$(dirname "$1"); for f in /tmp/scholark-v*.js; do cp "$f" "$dir/$(basename "$f")"; done; cp /tmp/scholark-runtime-loader.js "$dir/scholark-runtime-loader.js"; cp /tmp/scholark-v124-editorial-home.css "$dir/scholark-v124-editorial-home.css"; cp /app/scholaverum-planet-crest-r300.webp "$dir/scholaverum-planet-crest-r300.webp"; cp /tmp/scholark-v126-workspace-integrity.css "$dir/scholark-v126-workspace-integrity.css"; sed -i "s#</body>#<script defer src=\"scholark-runtime-loader.js?v=20261221-r314-device-reminder-reliability\"></script><script defer src=\"scholark-v101-core-foundation.js?v=20261221-r314-device-reminder-reliability\"></script><script defer src=\"scholark-v104-school-filter-guard.js?v=20260918-school-filter-v4\"></script><script defer src=\"scholark-v105-school-vwo.js?v=20260918-school-vwo-v7\"></script></body>#" "$1"' sh {} \; \
    && find /app -type f -name 'scholark-v*.js' ! -name 'scholark-v98-brand-migration.js' -exec sed -i 's#\<SCHOLARK\>#SCHOLAVERUM#g' {} + \
    && rm -f /tmp/scholark.zip /tmp/scholark_v23_patch.gz.b64 /tmp/scholark_v23_education.gz.b64 /tmp/scholark_v23.patch /tmp/scholark-prepaint-head.html /tmp/scholark-runtime-loader.js /tmp/scholark-v*.js /tmp/scholaverum-logo.webp /tmp/scholaverum-icon-512.webp /tmp/scholaverum-icon-512.png /tmp/scholaverum-logo-compat.png /tmp/scholaverum-logo-r246.png /tmp/scholark-v124-editorial-home.css

# Keep production builds deterministic and non-blocking. Security audits run separately;
# npm audit must never make a Render release fail because the advisory endpoint is unavailable.
RUN if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund; else npm install --omit=dev --no-audit --no-fund; fi \
    && npm install --omit=dev --no-save --no-audit --no-fund \
       pptxgenjs@4.0.1 \
       docx@9.8.1 \
       pdfkit@0.20.2 \
       pdf-parse@2.4.5 \
       mammoth@1.10.0 \
       jszip@3.10.2 \
       sanitize-html@2.18.0

ENV NODE_ENV=production
ENV SCHOLARK_RELEASE=r314-device-reminder-reliability
ENV SCHOLARK_TEST_MODE=0
ENV SCHOLARK_FREE_AI_ONLY=1
ENV SCHOLARK_AI_LIVE=1
ENV SCHOLARK_AI_PROVIDER=gemini
ENV POLLINATIONS_MODEL=gpt-5.6-sol
ENV POLLINATIONS_FAST_MODEL=openai-fast
ENV POLLINATIONS_BALANCED_MODEL=gpt-5.6-terra
ENV POLLINATIONS_PREMIUM_MODEL=gpt-5.6-sol
ENV POLLINATIONS_FALLBACK_MODEL=gpt-5.6-terra
ENV POLLINATIONS_LEARNING_MODEL=gpt-5.6-terra
ENV POLLINATIONS_TRANSLATION_MODEL=openai-fast
ENV POLLINATIONS_IMAGE_MODEL=flux
ENV POLLINATIONS_RESEARCH_MODEL=perplexity-fast
ENV SUPABASE_URL=https://yhafbwdnnpvuedycdkll.supabase.co
ENV SUPABASE_PUBLISHABLE_KEY=sb_publishable_1f1KQE-QMOM8rR3RqvQlsw__79lCn6A
ENV OPENAI_STUDIO_MODEL=gpt-5.6-terra
ENV OPENAI_LEARNING_MODEL=gpt-5.6-luna
ENV OPENAI_FAST_MODEL=gpt-5.6-luna
ENV OPENAI_BALANCED_MODEL=gpt-5.6-terra
ENV OPENAI_PREMIUM_MODEL=gpt-5.6-sol
ENV GEMINI_PRIMARY_MODEL=gemini-3.8-flash
ENV GEMINI_FAST_MODEL=gemini-3.8-flash
EXPOSE 10000

CMD ["node", "--import", "./server-key-shim.mjs", "--import", "./studio-ai-route.mjs", "--import", "./studio-media-route.mjs", "--import", "./studio-export-route.mjs", "--import", "./studio-reference-route.mjs", "--import", "./studio-research-route.mjs", "--import", "./studio-public-page-route.mjs", "--import", "./studio-public-artifact-route.mjs", "--import", "./scholark-school-resilience.mjs", "--import", "./scholark-school-route.mjs", "--import", "./scholark-school-strict.mjs", "--import", "./scholark-learning-route.mjs", "--import", "./scholark-billing-route.mjs", "--import", "./scholark-launch-route.mjs", "--import", "./scholark-gemini-primary.mjs", "--import", "./scholark-security-foundation.mjs", "--import", "./scholark-api-guard.mjs", "backend/server.mjs"]
