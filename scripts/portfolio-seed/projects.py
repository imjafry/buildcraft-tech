"""Portfolio seed content, taken from each project's live site (Nov 2026 crawl).

Every summary, overview and feature below paraphrases what the live page
itself says (meta description, hero and section headings). Nothing here is a
client quote, a result or a metric. `role` is "Redesign concept" where the
site calls itself a concept or prototype; confirm the rest before publishing.
"""

CATEGORIES = [
    # slug, name, position
    ("web-applications", "Web applications", 1),
    ("dashboards-admin", "Dashboards & admin", 2),
    ("e-commerce", "E-commerce", 3),
    ("apis-backend", "APIs & backend", 4),
    ("hospitality-travel", "Hospitality & travel", 5),
    ("health-wellness", "Health & wellness", 6),
    ("professional-services", "Professional services", 7),
    ("trades-local", "Trades & local services", 8),
]

DEV = "Design & development"
CONCEPT = "Redesign concept"


def F(title, description):
    return {"title": title, "description": description}


# crawl = Vercel project name used for screenshots and crawl data.
PROJECTS = [
    dict(
        crawl="pinch-travel", slug="pinch-travel", title="PINCH Travel", client="PINCH Travel",
        category="hospitality-travel", year="2025", role=DEV, featured=True,
        summary="Website for a bespoke luxury travel agency, built around signature itineraries, destinations and holiday types.",
        overview="PINCH plans tailor-made luxury holidays. The site leads with mood-based collections (adventure, calm, rare journeys) and lets visitors browse signature itineraries such as gorilla trekking in Uganda, a Tanzanian safari-to-beach escape and Thailand for families. A journal and a direct line to a travel expert sit in the main navigation.",
        features=[
            F("Signature itineraries", "Detailed trip pages for destinations across Africa and Southeast Asia."),
            F("Browse by mood and holiday type", "Hero collections that group trips by the kind of escape a traveller wants."),
            F("Travel journal", "An editorial section for stories and inspiration."),
            F("Talk to a travel expert", "Phone, email and opening hours always one click away."),
        ],
    ),
    dict(
        crawl="holiday-fixer-landing", slug="the-holiday-fixer", title="The Holiday Fixer", client="The Holiday Fixer",
        category="hospitality-travel", year="2026", role=DEV,
        summary="Recruitment landing page inviting people to start their own travel business as a Holiday Fixer.",
        overview="A single long-form page that explains the opportunity of becoming a home-based travel agent with the backing of an established agency. It walks visitors through the opportunity, the reasons to join, the existing fixers and an FAQ, and every section points to downloading the discovery pack.",
        features=[
            F("Discovery pack call to action", "One clear conversion goal repeated through the page."),
            F("The opportunity", "Explains how the business model works for a new fixer."),
            F("Meet the fixers", "Introduces the people already working with the agency."),
            F("FAQs", "Answers common questions before someone gets in touch."),
        ],
        media_only=True,
    ),
    dict(
        crawl="la-pinte-communale", slug="la-pinte-communale", title="La Pinte Communale", client="La Pinte Communale",
        category="hospitality-travel", year="2026", role=DEV, featured=True,
        summary="Restaurant website for a brasserie in Aigle: traditional dishes at lunch, a bistronomy menu in the evening.",
        overview="La Pinte Communale is a restaurant in the centre of Aigle with a light-wood, Pop Art dining room. The site presents the lunchtime brasserie offer and the evening bistronomy menu, highlights a few signature plates, publishes the full menu and a list of Swiss winemakers' wines, and invites enquiries for private events.",
        features=[
            F("Two services, one place", "Separate sections for the lunchtime brasserie and the evening bistronomy menu."),
            F("Signature plates", "A visual selection of dishes from the menu."),
            F("Full menu and wine list", "The complete menu and a list of Swiss winemakers' wines."),
            F("Private events", "A section for groups and celebrations."),
        ],
    ),
    dict(
        crawl="cafeduport", slug="cafe-du-port-vevey", title="Café du Port", client="Café du Port",
        category="hospitality-travel", year="2026", role=DEV,
        summary="Lakeside restaurant website in Vevey, focused on fish from Lake Geneva and table bookings.",
        overview="Café du Port faces the harbour in Vevey and specialises in fish from the lake. The site introduces the setting, lists house specialities such as perch fillets and lake trout, presents the two rooms available for private occasions and leads visitors to book a table.",
        features=[
            F("Lake specialities", "A menu section for perch, pike, trout and féra dishes."),
            F("Rooms for private occasions", "The first-floor room and La Pinte, for birthdays and gatherings."),
            F("Table booking", "Reservation prompts throughout the page."),
        ],
    ),
    dict(
        crawl="camping-club-vaudois", slug="camping-club-vaudois", title="Camping Caravaning Club Vaudois", client="Camping Caravaning Club Vaudois",
        category="hospitality-travel", year="2026", role=DEV,
        summary="One site for four campsites in Vaud: Villeneuve, Vallée de Joux, Villars-Gryon and Saint-Cergue.",
        overview="The club runs four campsites across the canton of Vaud, from the lake to the Alps and the Jura. The site presents them as four chapters of one journey, gives each campsite its own section, and shows what each destination offers in summer and in winter.",
        features=[
            F("Four destinations", "Les Horizons Bleus, Camping du Lac de Joux, Les Frassettes and Les Cheseaux."),
            F("Destination pages", "Each campsite with its own location and character."),
            F("Summer and winter", "Seasonal content for every site."),
        ],
    ),
    dict(
        crawl="pharmacie-drogueries", slug="pharmacie-droguerie-monachon", title="Pharmacie – Droguerie Monachon", client="Pharmacie – Droguerie Monachon",
        category="health-wellness", year="2026", role=DEV,
        summary="Website for a pharmacy in Ollon and a drugstore in Aigle, serving the Chablais since 1979.",
        overview="Three businesses share one site: the pharmacy in Ollon, the drugstore in Aigle and Conta-Wax® beeswax treatments. The site explains each, shows both addresses, and lists the services offered, from online prescriptions and vaccinations to health tests, travel health and video consultations.",
        features=[
            F("Two addresses, one site", "Pharmacy and drugstore presented side by side with their locations."),
            F("Services", "Online prescriptions, vaccinations, health tests, travel health and video advice."),
            F("Natural medicine", "Personalised advice on plant-based remedies."),
        ],
    ),
    dict(
        crawl="hident", slug="hident-blonay", title="hiDENT dental practice", client="hiDENT",
        category="health-wellness", year="2026", role=DEV,
        summary="Website for a private dental practice in Blonay, open since 2012.",
        overview="hiDENT is a private dental practice in the centre of Blonay. The site describes the practice's approach and treatments, its modern equipment and training, lists job openings, and makes it easy to call or request an appointment.",
        features=[
            F("Treatments", "An overview of the dental care offered."),
            F("Practice and equipment", "Introduces the team's approach and modern equipment."),
            F("Appointments", "Phone and appointment requests in the main navigation."),
            F("Jobs", "A section for open positions."),
        ],
    ),
    dict(
        crawl="solyluna-energies", slug="solyluna-energies", title="Solyluna énergies", client="Solyluna énergies",
        category="health-wellness", year="2026", role=DEV,
        summary="Website for a holistic therapist in Monthey offering one-to-one sessions, an online academy and group events.",
        overview="Valentina Leclercq works with clients in Monthey and remotely. The site sets out three ways to work with her: individual sessions, the Flow Reset online academy and monthly group circles, with upcoming dates announced on the page.",
        features=[
            F("Three ways to work together", "Individual sessions, the online academy and group events."),
            F("Flow Reset academy", "A dedicated section for the online programme."),
            F("Monthly circles", "Group events with upcoming dates."),
        ],
    ),
    dict(
        crawl="vivianehuber", slug="viviane-huber", title="Viviane Huber", client="Viviane Huber",
        category="health-wellness", year="2026", role=DEV,
        summary="Personal site for a Pilates coach, DJ and menopause companion in Vevey: one woman, three rhythms.",
        overview="Viviane Huber has coached Pilates for close to 20 years, DJs and hosts events, and supports women through peri-menopause and menopause. The site organises those three worlds and helps visitors pick where to start: a class or subscription, an event, or the EnVie programme.",
        features=[
            F("Three worlds", "Movement, events and menopause support, each with its own section."),
            F("Where to start", "A guided choice between classes, events and accompaniment."),
            F("Contact and location", "Practical details for Vevey."),
        ],
    ),
    dict(
        crawl="daunerarchitect", slug="martin-dauner-architect", title="Martin Dauner Architect", client="Martin Dauner",
        category="professional-services", year="2026", role=DEV, featured=True,
        summary="Portfolio site for an architect and cabinetmaker in Ollon: new houses, farm transformations and public buildings.",
        overview="Martin Dauner is both an architect and a cabinetmaker, working in the Chablais and beyond. The site presents a selection of work, including Chalet Gleux, Le Petit Mulet and a farm in Troistorrents, explains the two crafts, the materials he builds with and his ecological approach, and lists architecture competitions.",
        features=[
            F("Selected work", "Project pages for houses, farm transformations and studios."),
            F("Architect and cabinetmaker", "The two crafts explained side by side."),
            F("Materials and ecology", "What the buildings are made of and why."),
            F("Competitions", "A record of competition entries."),
        ],
    ),
    dict(
        crawl="pillaris", slug="pillaris", title="Pillaris", client="Pillaris",
        category="professional-services", year="2026", role=DEV,
        summary="Website for a consultancy supporting SME leaders in Romandy on strategy, management, organisation and HR.",
        overview="Pillaris works with leaders of small and medium businesses in French-speaking Switzerland. The site sets out four areas of support, from strategic advice to HR and performance, and describes a four-step approach: understand, question, transform, deliver.",
        features=[
            F("Four areas of support", "Strategy, leadership and management, organisation, HR and performance."),
            F("Four-step approach", "Understand, question, transform, deliver."),
            F("Contact", "A direct route to a first conversation."),
        ],
    ),
    dict(
        crawl="chanchaleuneconsulting", slug="chanchaleune-consulting", title="Chanchaleune Consulting", client="Chanchaleune Consulting",
        category="professional-services", year="2026", role=DEV,
        summary="Website for an independent insurance, pension and mortgage broker in La Tour-de-Peilz.",
        overview="Chanchaleune Consulting manages insurance for private clients and SMEs as a single point of contact. The site explains the services, covers private and business insurance and mortgages, lists partners and offers a contact and request form.",
        features=[
            F("One contact for all insurance", "The core promise, explained up front."),
            F("Private clients and SMEs", "Services split by audience."),
            F("Mortgages", "A section for home financing."),
            F("Requests", "A contact and enquiry form."),
        ],
    ),
    dict(
        crawl="delegato", slug="delegato", title="Delegato", client="Delegato",
        category="professional-services", year="2026", role=DEV,
        summary="Website for an outsourced back-office service for freelancers, entrepreneurs, SMEs and startups.",
        overview="Delegato takes on administrative and operational work so business owners can focus on their own. The site describes its services and who they are for, explains the reasons to outsource, shows three simple packages, answers common questions and invites visitors to book a free call. It is available in French and English.",
        features=[
            F("Services by client type", "Entrepreneurs, SMEs and startups."),
            F("Transparent packages", "Essentiel, Croissance and Partenaire plans."),
            F("Book a call", "A free discovery call as the main action."),
            F("Bilingual", "French and English versions."),
        ],
    ),
    dict(
        crawl="le-challenger-web", slug="le-challenger-du-web", title="Le Challenger du Web", client="Le Challenger du Web",
        category="professional-services", year="2026", role=DEV,
        summary="Website for a web studio in French-speaking Switzerland that offers a free homepage mock-up within 48 hours.",
        overview="Le Challenger du Web builds websites for independents and companies across Romandy. The site is built around one offer: challenge the studio to produce a personalised homepage mock-up in 48 hours, free and without commitment. It also explains the services, the approach and shows example work.",
        features=[
            F("Free mock-up offer", "The main call to action on every screen."),
            F("Approach", "We challenge, we imagine, we bring ideas to life, we support you."),
            F("Example work", "Sample sites for a cabinetmaker, a physiotherapist and a wine estate."),
        ],
    ),
    dict(
        crawl="naturacimica", slug="natura-chimica", title="Natura Chimica SA", client="Natura Chimica SA",
        category="professional-services", year="2026", role=DEV,
        summary="Website for an independent Swiss laboratory and engineering consultancy in microbiology and chemistry.",
        overview="Active since 1989, Natura Chimica SA is a consulting engineering firm and a laboratory specialised in microbiology and chemistry. The site presents its areas of expertise, starting with food safety, auditing and analysis, and introduces the team.",
        features=[
            F("Areas of expertise", "Food industry and other sectors, with audit and analysis services."),
            F("Team", "An available team as part of the service."),
            F("Contact", "A direct route for enquiries."),
        ],
    ),
    dict(
        crawl="espaces-services", slug="espaces-services", title="Espaces Services", client="Espaces Services",
        category="trades-local", year="2026", role=DEV,
        summary="Website for a firewood producer and grounds-maintenance company in Ollon, delivering across the Chablais.",
        overview="Espaces Services produces local firewood and looks after green spaces. The site lists its services, from garden maintenance and stump grinding to snow clearing and transport, and tells the story of the wood from log to delivered bundle.",
        features=[
            F("Services", "Grounds maintenance, firewood, chipping, stump grinding, snow clearing and transport."),
            F("From log to firewood", "A step-by-step story of how the wood is cut, sorted and dried."),
            F("Collection or delivery", "Pick-up in Ollon or delivery from Saint-Maurice to Villeneuve."),
        ],
    ),
    dict(
        crawl="taxi-alize", slug="taxi-alize", title="Taxi Alizé", client="Taxi Alizé SARL",
        category="trades-local", year="2026", role=DEV,
        summary="Website for a taxi company in Monthey covering private, business, VIP and airport transport.",
        overview="Taxi Alizé SARL offers transport for private and business customers in Monthey and the region. The site introduces the company and its services, including VIP transport and airport transfers, with contact details close at hand.",
        features=[
            F("Services", "Private and business transport, VIP transport and airport transfers."),
            F("About the company", "Who the team is."),
            F("Contact", "Booking details on every page."),
        ],
    ),
    dict(
        crawl="futureamarbre", slug="futura-marbre", title="Futura Marbre", client="Futura Marbre",
        category="trades-local", year="2026", role=DEV,
        summary="Website for a Swiss importer of marble blocks and slabs from its own quarries, including Port Laurent.",
        overview="Futura Marbre has been based in Switzerland since 2019 and imports marble blocks and slabs from its own quarries in Africa. The site tells the company's story, presents the quarries, collections and a gallery, shows applications from kitchens to renovation, and is available in French and English.",
        features=[
            F("Quarries and story", "Where the stone comes from."),
            F("Collections and gallery", "The marbles on offer, with photography."),
            F("Applications", "Ceramics, glass and kitchens; renovation and decor."),
            F("Bilingual", "French and English versions."),
        ],
    ),
    dict(
        crawl="mozaik-carrelages", slug="mozaik-carrelages", title="Mozaïk Carrelages", client="Mozaïk Carrelages SARL",
        category="trades-local", year="2026", role=DEV,
        summary="Website for a family tiling company in Vevey working on residential and commercial projects.",
        overview="Mozaïk Carrelages is a family business laying tiles and parquet in Vevey. The site explains why to choose the company, lists services, shows completed work and parquet projects, and gives opening hours and contact details.",
        features=[
            F("Services", "Tiling and parquet for homes and businesses."),
            F("Completed work", "A gallery of projects."),
            F("Hours and contact", "Practical details in the footer."),
        ],
    ),
    dict(
        crawl="prodelec", slug="prodelec", title="PRODELEC", client="PRODELEC Sàrl",
        category="trades-local", year="2026", role=DEV, featured=True,
        summary="Website for an electrical, solar and telecom installer in Villeneuve, working across Valais, Vaud and Fribourg.",
        overview="PRODELEC handles electrical, photovoltaic and telecommunications installations for homes, businesses and infrastructure. The site presents its three trades, turnkey solar, a one-team process from study to maintenance and projects across the region, and offers a free quote.",
        features=[
            F("Three trades", "Electrical, photovoltaic and telecom installations."),
            F("Turnkey solar", "A dedicated section for photovoltaic projects."),
            F("Process", "Study, design, installation and maintenance."),
            F("Projects", "Work across Valais, Vaud and Fribourg."),
        ],
    ),
    dict(
        crawl="arabian-barber", slug="arabian-barber", title="Arabian Barber", client="Arabian Barber",
        category="trades-local", year="2026", role=DEV,
        summary="Website for a modern barbershop in Nottingham offering haircuts, beard trims and traditional grooming.",
        overview="Arabian Barber pairs traditional grooming with a modern shop in Nottingham. The site presents the menu of services, from signature haircuts and beard sculpting to face steam, colour and skin care, and invites visitors to come in.",
        features=[
            F("Service menu", "Haircuts, beard sculpt, face steam, hair treatment, colour and skin care."),
            F("Brand story", "Where heritage meets the now."),
            F("Visit", "Location and booking prompts."),
        ],
    ),
    dict(
        crawl="a2zm", slug="a2z-mobile-mechanics", title="A2Z Mobile Mechanics", client="A2Z Mobile Mechanics",
        category="trades-local", year="2026", role=CONCEPT,
        summary="Redesign concept for a mobile mechanic service that repairs cars at the customer's door.",
        overview="A redesign concept for A2Z Mobile Mechanics. It presents the services, from oil changes and brakes to diagnostics, explains how it works in four steps (book online, the mechanic comes to you, get fixed, drive away) and leads with a free quote.",
        features=[
            F("Free quote", "The main call to action."),
            F("Services", "Oil change, brakes, battery, diagnostics, maintenance and repairs."),
            F("How it works", "Four steps from booking to driving away."),
        ],
    ),
    dict(
        crawl="irie-garage", slug="irie-garage", title="Irie Garage", client="Irie Garage",
        category="trades-local", year="2026", role=DEV,
        summary="Website for a mobile mechanic in Bristol offering servicing, repairs, MOT preparation and call-outs.",
        overview="Irie Garage brings the garage to the customer across Bristol. The site presents servicing, repairs, MOT preparation and mobile call-outs, and walks through the journey from first call to open road.",
        features=[
            F("Services", "Servicing, repairs, MOT prep and call-outs."),
            F("From first call to open road", "How a job runs, step by step."),
        ],
    ),
    dict(
        crawl="gtg-mobile-mechanic", slug="gtg-mobile-mechanic", title="GTG Mobile Mechanic", client="GTG Mobile Mechanic",
        category="trades-local", year="2026", role=DEV,
        summary="Website for a mobile mechanic offering dealership-grade servicing at the customer's door, with upfront pricing.",
        overview="GTG Mobile Mechanic offers dealership-quality work delivered to the driveway. The site lists services with upfront pricing, from diagnostics and brake work to clutch and timing-belt replacement, and compares main-dealer costs with the mobile service.",
        features=[
            F("Upfront pricing", "Services and prices listed openly."),
            F("Mobile dispatch", "The mechanic comes to the customer."),
            F("Dealer comparison", "Main-dealer costs compared with the mobile service."),
        ],
    ),
    dict(
        crawl="kairo", slug="kleria", title="Kleria", client="",
        category="web-applications", year="2026", role=DEV, featured=True,
        summary="Marketing site for Kleria, online booking software that refills free slots and follows up with lapsed clients.",
        overview="Kleria is an online booking tool for appointment-based businesses. The site explains how it re-offers freed-up slots and reminds clients who haven't come back, adapts its vocabulary to sectors from beauty and health to automotive and pet care, shows pricing and leads to a 14-day free trial or a demo.",
        features=[
            F("Sector-specific wording", "The same engine, adapted to each trade's vocabulary."),
            F("Pricing and free trial", "Plans and a 14-day trial without a card."),
            F("Integrations", "Works with the tools a business already uses."),
            F("Demo", "An explorable demo from the hero."),
        ],
    ),
    dict(
        crawl="bloomq", slug="bloomola", title="Bloomola", client="",
        category="web-applications", year="2025", role=DEV,
        summary="AI-assisted web app that analyses assessment questions using Bloom's Taxonomy.",
        overview="Bloomola helps educators improve their questions. Users upload questions as PDF, DOCX or TXT files, the app classifies them against Bloom's Taxonomy and shows the results visually, with suggestions for improvement. The site includes features, a how-it-works section, an FAQ and sign-in.",
        features=[
            F("File upload", "PDF, DOCX or TXT with drag and drop."),
            F("AI analysis", "Questions classified by Bloom's Taxonomy level."),
            F("Visual analytics", "Results shown as interactive charts."),
            F("Improve questions", "Suggestions to raise the cognitive level."),
        ],
    ),
    dict(
        crawl="sun-seeker-booking-hub", slug="reservespot", title="Reservespot", client="",
        category="web-applications", year="2025", role=DEV,
        summary="Booking web app that lets guests reserve a sun lounger before they leave their room.",
        overview="Reservespot starts with a QR code: guests scan it, or enter their accommodation code, to start a reservation for a sun spot. The app is multilingual and built for use on a phone.",
        features=[
            F("QR code start", "Scan or upload a QR image, or enter a code manually."),
            F("Mobile-first booking", "Designed for guests on their phones."),
            F("Multilingual", "Language selection from the first screen."),
        ],
    ),
    dict(
        crawl="offmarket-psi", slug="exclusimmo", title="Exclusimmo", client="Exclusimmo",
        category="web-applications", year="2025", role=DEV, featured=True,
        summary="Members' property platform for exclusive rentals and sales in French-speaking Switzerland.",
        overview="Exclusimmo gives members access to off-market property opportunities in Romandy and lets them delegate their search. The site lists newly available properties with price, size and rooms, explains the services, and handles membership and sign-in.",
        features=[
            F("Property listings", "New rentals and sales with key details."),
            F("Membership", "Sign-up and sign-in for exclusive access."),
            F("Delegated search", "A service to hand over the property search."),
        ],
        stack_extra=["Supabase"],
    ),
    dict(
        crawl="ndis-mvp", slug="ndiscare", title="NDISCare", client="",
        category="dashboards-admin", year="2025", role=DEV,
        summary="MVP of a management platform for NDIS providers, with role-based sign-in for each type of professional.",
        overview="NDISCare is a participant management system for providers under Australia's National Disability Insurance Scheme. This MVP covers secure sign-in and registration with separate roles for provider admins, support workers, support coordinators and allied health professionals.",
        features=[
            F("Role-based access", "Provider admin, support worker, support coordinator and allied health roles."),
            F("Secure sign-in", "Login and registration for NDIS professionals."),
        ],
    ),
    dict(
        crawl="mielleriealliaz", slug="miellerie-de-l-alliaz", title="Miellerie de l'Alliaz", client="Miellerie de l'Alliaz",
        category="e-commerce", year="2026", role=CONCEPT,
        summary="Redesign and online-shop prototype for a small organic honey producer above Montreux.",
        overview="A prototype for a new website and shop for the Miellerie de l'Alliaz, a small beekeeping operation in the Vallon de Villard. It presents the products, from spring and summer honey to comb honey and propolis tincture, and explains the organic, non-intensive way the bees are kept.",
        features=[
            F("Product range", "Organic honeys and propolis, ready for a shop."),
            F("Beekeeping values", "Organic, non-intensive, transhumance."),
            F("Story", "From Lake Geneva to the alpine pastures."),
        ],
    ),
]
