import logging
from decimal import Decimal
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models.models import (
    DesignAsset,
    FaqItem,
    Template,
    TemplateCategory,
    TemplatePage,
    Testimonial,
    User,
    UserProfile,
    WebsiteContent,
    WebsiteSetting,
)

logger = logging.getLogger("wedly.seed")
settings = get_settings()


CATEGORIES_DATA = [
    {
        "name": "Traditional Wedding",
        "slug": "traditional-wedding",
        "description": "Timeless heirloom crests, classic serif typography, and formal ceremony elegance.",
        "icon": "Crown",
        "sort_order": 1,
    },
    {
        "name": "Bengali Wedding",
        "slug": "bengali-wedding",
        "description": "Inspired by Shonar Bangla alpana art, sindoor crimson, and jamdani motifs.",
        "icon": "Sparkles",
        "sort_order": 2,
    },
    {
        "name": "Indian Wedding",
        "slug": "indian-wedding",
        "description": "Grand palace arches, royal maroon, and festive sangeet celebrations.",
        "icon": "Landmark",
        "sort_order": 3,
    },
    {
        "name": "Islamic Wedding",
        "slug": "islamic-wedding",
        "description": "Geometric arabesque borders, emerald and gold palettes for Nikah & Walima.",
        "icon": "Moon",
        "sort_order": 4,
    },
    {
        "name": "Hindu Wedding",
        "slug": "hindu-wedding",
        "description": "Sacred lotus mandaps, vermilion & marigold hues for Vivah & Haldi.",
        "icon": "Flower2",
        "sort_order": 5,
    },
    {
        "name": "Modern Wedding",
        "slug": "modern-wedding",
        "description": "Editorial layouts, architectural lines, and contemporary monochrome contrast.",
        "icon": "Layers",
        "sort_order": 6,
    },
    {
        "name": "Minimal Wedding",
        "slug": "minimal-wedding",
        "description": "Airy linen whites, whisper-thin rules, and serene botanical touches.",
        "icon": "Feather",
        "sort_order": 7,
    },
    {
        "name": "Royal Wedding",
        "slug": "royal-wedding",
        "description": "Imperial heraldry, midnight & gold gilded frames for grand celebrations.",
        "icon": "Gem",
        "sort_order": 8,
    },
    {
        "name": "Floral Wedding",
        "slug": "floral-wedding",
        "description": "Romantic garden blooms, blush petals, and soft sage botanical vines.",
        "icon": "Flower",
        "sort_order": 9,
    },
    {
        "name": "Luxury Wedding",
        "slug": "luxury-wedding",
        "description": "Champagne pearl textures, rose-gold accents, and couture stationery styling.",
        "icon": "Award",
        "sort_order": 10,
    },
    {
        "name": "Engagement",
        "slug": "engagement",
        "description": "Chic ring announcements and intimate soirée invitations.",
        "icon": "Heart",
        "sort_order": 11,
    },
    {
        "name": "Anniversary",
        "slug": "anniversary",
        "description": "Milestone celebration keepsakes adorned with golden laurel wreaths.",
        "icon": "Star",
        "sort_order": 12,
    },
]


TEMPLATES_DATA: List[Dict[str, Any]] = [
    {
        "category_slug": "traditional-wedding",
        "name": "Heritage Velvet Crest",
        "slug": "heritage-velvet-crest",
        "description": "An heirloom burgundy and champagne gold suite featuring an engraved monogram crest, classic editorial typography, and ornate double frames.",
        "is_featured": True,
        "style": {
            "primaryColor": "#6D1A36",
            "secondaryColor": "#D4AF37",
            "backgroundColor": "#FAF5EE",
            "surfaceColor": "#FFFDF9",
            "textColor": "#2D1820",
            "mutedColor": "#7A5C66",
            "headingFont": "Playfair Display",
            "bodyFont": "Cormorant Garamond",
            "accentFont": "Great Vibes",
            "motif": "arch-crest",
            "borderStyle": "double-ornate",
            "layoutVariant": "classic-centered",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Alexander Vance",
            "bride_name": "Eleanor Sterling",
            "groom_parents": "Mr. Arthur & Mrs. Clara Vance",
            "bride_parents": "Dr. Julian & Mrs. Evelyn Sterling",
            "wedding_title": "The Wedding Celebration",
            "couple_intro": "Two hearts united by quiet mornings, shared libraries, and a promise to walk every season together.",
            "custom_message": "Together with our families, we joyfully invite you to witness and celebrate our marriage vows.",
            "wedding_date": "2027-06-19",
            "story": "From an autumn bookstore encounter in Edinburgh to a candlelit proposal beneath ancient oaks, every chapter led us here.",
            "events": [
                {"event_type": "Engagement", "title": "Welcome Cocktail Soirée", "event_date": "2027-06-18", "start_time": "18:30", "end_time": "21:30", "venue_name": "The Conservatory Terrace", "venue_address": "42 Rosehill Avenue, Charleston", "description": "Champagne reception and acoustic strings."},
                {"event_type": "Wedding Ceremony", "title": "Solemnization of Vows", "event_date": "2027-06-19", "start_time": "16:00", "end_time": "17:30", "venue_name": "St. Jude Heritage Chapel", "venue_address": "118 Magnolia Walk, Charleston", "description": "Formal attire in burgundy, ivory, or champagne."},
                {"event_type": "Reception", "title": "Candlelight Banquet & Waltz", "event_date": "2027-06-19", "start_time": "19:00", "end_time": "23:30", "venue_name": "Grand Ballroom at Belvedere", "venue_address": "200 Harbour Blvd, Charleston", "description": "Four-course dinner followed by dancing."},
            ],
        },
    },
    {
        "category_slug": "bengali-wedding",
        "name": "Shonar Bangla Alpana",
        "slug": "shonar-bangla-alpana",
        "description": "Inspired by traditional Bengali alpana lotus art, sindoor crimson, and golden jamdani borders crafted for Subho Bibaho celebrations.",
        "is_featured": True,
        "style": {
            "primaryColor": "#9E1B32",
            "secondaryColor": "#D99B26",
            "backgroundColor": "#FFF8EE",
            "surfaceColor": "#FFFCF6",
            "textColor": "#331419",
            "mutedColor": "#7B4B52",
            "headingFont": "Cinzel",
            "bodyFont": "Lora",
            "accentFont": "Alex Brush",
            "motif": "alpana-lotus",
            "borderStyle": "jamdani-woven",
            "layoutVariant": "heritage-framed",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Aarav Chatterjee",
            "bride_name": "Raima Sen",
            "groom_parents": "Sri Subrata & Smt. Ananya Chatterjee",
            "bride_parents": "Sri Debashis & Smt. Madhuri Sen",
            "wedding_title": "Subho Bibaho",
            "couple_intro": "Bound by Tagore melodies, monsoon tea, and the blessings of both our families.",
            "custom_message": "With heartfelt warmth and blessings of elders, we invite you to grace our Shubho Bibaho and Bou Bhaat.",
            "wedding_date": "2027-11-24",
            "story": "What began during Durga Puja pandal hopping in Kolkata blossomed into a lifelong bond across continents.",
            "events": [
                {"event_type": "Haldi", "title": "Gaye Holud Ceremony", "event_date": "2027-11-23", "start_time": "09:30", "end_time": "13:00", "venue_name": "Sen Courtyard", "venue_address": "14 Ballygunge Circular Rd, Kolkata", "description": "Traditional turmeric blessings and folk music."},
                {"event_type": "Wedding Ceremony", "title": "Subho Drishti & Mala Badal", "event_date": "2027-11-24", "start_time": "18:30", "end_time": "22:30", "venue_name": "Rajbari Heritage Lawn", "venue_address": "88 Alipore Gardens, Kolkata", "description": "Auspicious evening rituals and Bengali feast."},
                {"event_type": "Reception", "title": "Preeti Bhoj & Bou Bhaat", "event_date": "2027-11-26", "start_time": "19:30", "end_time": "23:00", "venue_name": "Sonar Bangla Pavilion", "venue_address": "5 EM Bypass, Kolkata", "description": "Evening reception with classical sitar recital."},
            ],
        },
    },
    {
        "category_slug": "indian-wedding",
        "name": "Maharaja Palace Haveli",
        "slug": "maharaja-palace-haveli",
        "description": "Regal Rajasthani jharokha arches, royal maroon velvet tones, and antique gold filigree made for multi-day royal Indian weddings.",
        "is_featured": True,
        "style": {
            "primaryColor": "#5C1120",
            "secondaryColor": "#C99A3B",
            "backgroundColor": "#FBF3E4",
            "surfaceColor": "#FFFDF8",
            "textColor": "#2C1518",
            "mutedColor": "#755256",
            "headingFont": "Cinzel Decorative",
            "bodyFont": "Plus Jakarta Sans",
            "accentFont": "Great Vibes",
            "motif": "mughal-jharokha",
            "borderStyle": "palace-arch",
            "layoutVariant": "palace-arch",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Vikramaditya Rathore",
            "bride_name": "Meera Singhania",
            "groom_parents": "Maharaj Devendra & Maharani Gayatri Rathore",
            "bride_parents": "Mr. Rajeev & Mrs. Nandini Singhania",
            "wedding_title": "Shubh Vivah Mahotsav",
            "couple_intro": "Celebrating heritage, devotion, and a luminous future amidst palace courtyards.",
            "custom_message": "Your gracious presence is requested as we celebrate three days of music, vows, and royal hospitality.",
            "wedding_date": "2027-12-11",
            "story": "Introduced by childhood friends in Udaipur, our journey has been filled with vibrant festivals and quiet understanding.",
            "events": [
                {"event_type": "Mehendi", "title": "Courtyard Mehendi Brunch", "event_date": "2027-12-10", "start_time": "11:00", "end_time": "15:30", "venue_name": "Saffron Bagh", "venue_address": "Jagmandir Palace Rd, Udaipur", "description": "Henna artisans, dhol beats, and floral swings."},
                {"event_type": "Sangeet", "title": "Starlit Sangeet Gala", "event_date": "2027-12-10", "start_time": "19:30", "end_time": "23:45", "venue_name": "Darbar Hall", "venue_address": "City Palace Complex, Udaipur", "description": "Family performances and gala dinner."},
                {"event_type": "Wedding Ceremony", "title": "Baraat & Royal Pheras", "event_date": "2027-12-11", "start_time": "17:00", "end_time": "21:30", "venue_name": "Lakeview Mandap", "venue_address": "Pichola Promenade, Udaipur", "description": "Sunset vows overlooking Lake Pichola."},
            ],
        },
    },
    {
        "category_slug": "islamic-wedding",
        "name": "Noor Crescent Nikah",
        "slug": "noor-crescent-nikah",
        "description": "Serene emerald pine, warm brass calligraphy frames, and intricate eight-point geometric star borders for Nikah and Walima.",
        "is_featured": True,
        "style": {
            "primaryColor": "#134E4A",
            "secondaryColor": "#D4AF37",
            "backgroundColor": "#F6F8F5",
            "surfaceColor": "#FFFFFF",
            "textColor": "#162A28",
            "mutedColor": "#57706D",
            "headingFont": "Cormorant Garamond",
            "bodyFont": "Inter",
            "accentFont": "Alex Brush",
            "motif": "islamic-geometric",
            "borderStyle": "arabesque-gold",
            "layoutVariant": "classic-centered",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Zayn Al-Mansoor",
            "bride_name": "Amina Rahman",
            "groom_parents": "Mr. Tariq & Mrs. Fatima Al-Mansoor",
            "bride_parents": "Dr. Farhan & Mrs. Nadia Rahman",
            "wedding_title": "Nikah & Walima Invitation",
            "couple_intro": "In the name of Allah, the Most Gracious, the Most Merciful, two souls embark on a blessed covenant.",
            "custom_message": "With gratitude and prayers, our families warmly invite you to share in the joy of our Nikah and Walima.",
            "wedding_date": "2027-05-08",
            "story": "Brought together by faith, family values, and a shared dedication to community service.",
            "events": [
                {"event_type": "Mehendi", "title": "Mehndi & Dholki Evening", "event_date": "2027-05-07", "start_time": "18:00", "end_time": "22:00", "venue_name": "Jasmine Courtyard", "venue_address": "18 Crescent Lane, London", "description": "Intimate gathering with traditional sweets and henna."},
                {"event_type": "Wedding Ceremony", "title": "Sacred Nikah Ceremony", "event_date": "2027-05-08", "start_time": "14:00", "end_time": "16:30", "venue_name": "Al-Noor Heritage Hall", "venue_address": "94 Kensington Park, London", "description": "Nikah sermon, Qubool Hai, and Dua."},
                {"event_type": "Walima", "title": "Grand Walima Banquet", "event_date": "2027-05-09", "start_time": "18:30", "end_time": "22:30", "venue_name": "The Savoy Conservatory", "venue_address": "Strand, London", "description": "Evening dinner hosted by the groom's family."},
            ],
        },
    },
    {
        "category_slug": "hindu-wedding",
        "name": "Mandap Lotus Shastra",
        "slug": "mandap-lotus-shastra",
        "description": "Sacred vermilion, marigold amber, and temple lotus motifs crafted with auspicious reverence for traditional Hindu ceremonies.",
        "is_featured": False,
        "style": {
            "primaryColor": "#A8331B",
            "secondaryColor": "#E59A1A",
            "backgroundColor": "#FFF9EB",
            "surfaceColor": "#FFFDF7",
            "textColor": "#36180F",
            "mutedColor": "#7E5547",
            "headingFont": "Playfair Display",
            "bodyFont": "DM Sans",
            "accentFont": "Great Vibes",
            "motif": "sacred-lotus",
            "borderStyle": "temple-pillar",
            "layoutVariant": "heritage-framed",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Karthik Subramanian",
            "bride_name": "Anjali Deshmukh",
            "groom_parents": "Sri Venkat & Smt. Lakshmi Subramanian",
            "bride_parents": "Sri Prakash & Smt. Sunita Deshmukh",
            "wedding_title": "Mangal Vivah",
            "couple_intro": "Seven sacred steps around the agni, guided by Vedic chants and timeless love.",
            "custom_message": "Seek your blessings as Karthik and Anjali begin their Grihastha journey together.",
            "wedding_date": "2027-02-14",
            "story": "From classical music rehearsals in Chennai to sunset walks along Marine Drive.",
            "events": [
                {"event_type": "Haldi", "title": "Haldi & Ganesh Puja", "event_date": "2027-02-13", "start_time": "09:00", "end_time": "12:00", "venue_name": "Lotus Courtyard", "venue_address": "22 Temple View Rd, Pune", "description": "Morning invocation and marigold shower."},
                {"event_type": "Wedding Ceremony", "title": "Muhurtham & Saptapadi", "event_date": "2027-02-14", "start_time": "10:15", "end_time": "13:30", "venue_name": "Vedic Pavilion", "venue_address": "105 Banyan Estate, Pune", "description": "Traditional wedding followed by Sadya lunch."},
                {"event_type": "Reception", "title": "Evening Sangeet & Dinner", "event_date": "2027-02-14", "start_time": "19:00", "end_time": "22:30", "venue_name": "Crystal Lawn", "venue_address": "105 Banyan Estate, Pune", "description": "Music, blessings, and celebratory dinner."},
            ],
        },
    },
    {
        "category_slug": "modern-wedding",
        "name": "Atelier Noir & Ivory",
        "slug": "atelier-noir-ivory",
        "description": "High-fashion magazine typography, architectural hairlines, and crisp charcoal-on-ivory minimalism for contemporary couples.",
        "is_featured": True,
        "style": {
            "primaryColor": "#1C1917",
            "secondaryColor": "#C5A572",
            "backgroundColor": "#FAF9F6",
            "surfaceColor": "#FFFFFF",
            "textColor": "#18181B",
            "mutedColor": "#6B6560",
            "headingFont": "Bodoni Moda",
            "bodyFont": "Inter",
            "accentFont": "Cormorant Garamond",
            "motif": "editorial-monogram",
            "borderStyle": "architectural-line",
            "layoutVariant": "editorial-split",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Julian Mercer",
            "bride_name": "Camille Laurent",
            "groom_parents": "Mr. Thomas & Mrs. Claire Mercer",
            "bride_parents": "M. Henri & Mme. Sophie Laurent",
            "wedding_title": "Are Getting Married",
            "couple_intro": "An intimate weekend of design, fine dining, and quiet vows in the heart of Paris.",
            "custom_message": "Join us for an unforgettable weekend celebrating love, art, and lifelong friendship.",
            "wedding_date": "2027-09-18",
            "story": "Met at Milan Design Week, engaged on a rainy morning overlooking the Seine.",
            "events": [
                {"event_type": "Engagement", "title": "Aperitivo at Rooftop Atelier", "event_date": "2027-09-17", "start_time": "18:00", "end_time": "21:00", "venue_name": "Galerie Saint-Honoré", "venue_address": "19 Rue Saint-Honoré, Paris", "description": "Cocktails and vinyl sets."},
                {"event_type": "Wedding Ceremony", "title": "Ceremony in the Courtyard", "event_date": "2027-09-18", "start_time": "16:30", "end_time": "18:00", "venue_name": "Hôtel de Bourrienne", "venue_address": "58 Rue d'Hauteville, Paris", "description": "Black-tie minimalist dress code."},
                {"event_type": "Reception", "title": "Chef's Tasting & Afterparty", "event_date": "2027-09-18", "start_time": "19:30", "end_time": "01:00", "venue_name": "Pavillon Vendôme", "venue_address": "7 Place Vendôme, Paris", "description": "Long-table supper and late-night espresso martinis."},
            ],
        },
    },
    {
        "category_slug": "minimal-wedding",
        "name": "Serein Linen Studio",
        "slug": "serein-linen-studio",
        "description": "Soft warm taupe, breathing whitespace, and delicate hand-drawn olive branches for understated coastal or vineyard weddings.",
        "is_featured": False,
        "style": {
            "primaryColor": "#5E5045",
            "secondaryColor": "#B89F86",
            "backgroundColor": "#F8F6F2",
            "surfaceColor": "#FFFFFF",
            "textColor": "#332C26",
            "mutedColor": "#7E7267",
            "headingFont": "Fraunces",
            "bodyFont": "Plus Jakarta Sans",
            "accentFont": "Cormorant Garamond",
            "motif": "minimal-olive",
            "borderStyle": "thin-hairline",
            "layoutVariant": "minimal-airy",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Noah Lindqvist",
            "bride_name": "Hannah Brooks",
            "groom_parents": "Mr. Erik & Mrs. Astrid Lindqvist",
            "bride_parents": "Mr. David & Mrs. Sarah Brooks",
            "wedding_title": "Together Forever",
            "couple_intro": "Slow mornings, coastal breezes, and an intimate gathering with our dearest people.",
            "custom_message": "We would be honored to have you beside us as we say I do under the olive trees.",
            "wedding_date": "2027-07-10",
            "story": "Five years of weekend hikes, handmade ceramics, and building a calm home together.",
            "events": [
                {"event_type": "Wedding Ceremony", "title": "Garden Vows", "event_date": "2027-07-10", "start_time": "16:30", "end_time": "17:30", "venue_name": "Sunstone Olive Grove", "venue_address": "125 Refugio Rd, Santa Ynez", "description": "Linen and earth-toned attire encouraged."},
                {"event_type": "Reception", "title": "Al Fresco Farm Supper", "event_date": "2027-07-10", "start_time": "18:00", "end_time": "22:30", "venue_name": "Sunstone Courtyard", "venue_address": "125 Refugio Rd, Santa Ynez", "description": "Local vintages, wood-fired dinner, and string lights."},
            ],
        },
    },
    {
        "category_slug": "royal-wedding",
        "name": "Versailles Imperial Gold",
        "slug": "versailles-imperial-gold",
        "description": "Midnight sapphire velvet paired with burnished 24k gold filigree crests and stately ceremonial serif headings.",
        "is_featured": True,
        "style": {
            "primaryColor": "#1B263B",
            "secondaryColor": "#D4AF37",
            "backgroundColor": "#F9F5EB",
            "surfaceColor": "#FFFDF8",
            "textColor": "#141D2E",
            "mutedColor": "#5B6476",
            "headingFont": "Cinzel",
            "bodyFont": "Cormorant Garamond",
            "accentFont": "Great Vibes",
            "motif": "royal-crown",
            "borderStyle": "filigree-corner",
            "layoutVariant": "classic-centered",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Sebastian Beaumont",
            "bride_name": "Victoria Kensington",
            "groom_parents": "Lord Richard & Lady Margaret Beaumont",
            "bride_parents": "Sir Edward & Lady Charlotte Kensington",
            "wedding_title": "The Royal Union",
            "couple_intro": "A celebration of timeless grace, noble heritage, and enduring devotion.",
            "custom_message": "You are cordially invited to attend the wedding ceremony and black-tie gala banquet.",
            "wedding_date": "2027-08-21",
            "story": "First introduced at a charity concert in Vienna, united forever in Oxfordshire.",
            "events": [
                {"event_type": "Wedding Ceremony", "title": "Cathedral Ceremony", "event_date": "2027-08-21", "start_time": "15:00", "end_time": "16:30", "venue_name": "Blenheim Chapel", "venue_address": "Woodstock, Oxfordshire", "description": "White tie or formal evening gowns."},
                {"event_type": "Reception", "title": "Gilded Ballroom Gala", "event_date": "2027-08-21", "start_time": "18:30", "end_time": "23:59", "venue_name": "The Long Library", "venue_address": "Blenheim Estate, Oxfordshire", "description": "Orchestral banquet and midnight fireworks."},
            ],
        },
    },
    {
        "category_slug": "floral-wedding",
        "name": "Rosewater Botanical Garden",
        "slug": "rosewater-botanical-garden",
        "description": "Romantic dusty rose calligraphy, hand-crafted floral wreaths, and sage leaf accents on petal-soft blush ivory.",
        "is_featured": True,
        "style": {
            "primaryColor": "#9D4E63",
            "secondaryColor": "#6B8E6E",
            "backgroundColor": "#FFF7F8",
            "surfaceColor": "#FFFFFF",
            "textColor": "#362028",
            "mutedColor": "#85626D",
            "headingFont": "Playfair Display",
            "bodyFont": "Lora",
            "accentFont": "Great Vibes",
            "motif": "botanical-roses",
            "borderStyle": "floral-vine",
            "layoutVariant": "botanical-card",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Liam Callahan",
            "bride_name": "Clara Meadow",
            "groom_parents": "Mr. Patrick & Mrs. Helen Callahan",
            "bride_parents": "Mr. George & Mrs. Rose Meadow",
            "wedding_title": "Blooming Forever",
            "couple_intro": "Surrounded by garden roses, sunlit glasshouses, and the warmth of everyone we love.",
            "custom_message": "Come celebrate with us among the conservatory blooms as we begin our forever.",
            "wedding_date": "2027-05-29",
            "story": "We fell in love tending a community rooftop garden in Portland.",
            "events": [
                {"event_type": "Wedding Ceremony", "title": "Glasshouse Vows", "event_date": "2027-05-29", "start_time": "16:00", "end_time": "17:00", "venue_name": "Kew Botanical Pavilion", "venue_address": "410 Conservatory Way, Portland", "description": "Pastel garden cocktail attire."},
                {"event_type": "Reception", "title": "Garden Dinner & Dancing", "event_date": "2027-05-29", "start_time": "17:30", "end_time": "22:30", "venue_name": "Rosewood Orangery", "venue_address": "410 Conservatory Way, Portland", "description": "Seasonal tasting menu under hanging wisteria."},
            ],
        },
    },
    {
        "category_slug": "luxury-wedding",
        "name": "Champagne Pearl Soirée",
        "slug": "champagne-pearl-soiree",
        "description": "Couture espresso-bronze typography, rose-gold foil accents, and pearl-ivory depth crafted for black-tie luxury celebrations.",
        "is_featured": True,
        "style": {
            "primaryColor": "#4A2C2A",
            "secondaryColor": "#C88A70",
            "backgroundColor": "#FDF8F4",
            "surfaceColor": "#FFFFFF",
            "textColor": "#2C1D1B",
            "mutedColor": "#7B635E",
            "headingFont": "Libre Baskerville",
            "bodyFont": "Montserrat",
            "accentFont": "Alex Brush",
            "motif": "pearl-chandelier",
            "borderStyle": "beveled-gold",
            "layoutVariant": "classic-centered",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Mateo Rossi",
            "bride_name": "Sophia Bellini",
            "groom_parents": "Sig. Lorenzo & Sig.ra Elena Rossi",
            "bride_parents": "Sig. Marco & Sig.ra Giulia Bellini",
            "wedding_title": "La Dolce Vita",
            "couple_intro": "An evening of champagne toasts, lakeside candlelight, and Italian timelessness.",
            "custom_message": "We invite you to Lake Como for an unforgettable celebration of love and family.",
            "wedding_date": "2027-09-04",
            "story": "From Rome's cobblestone piazzas to a sunset boat ride on Lake Como.",
            "events": [
                {"event_type": "Wedding Ceremony", "title": "Villa Terrace Vows", "event_date": "2027-09-04", "start_time": "17:00", "end_time": "18:30", "venue_name": "Villa Balbianello Gardens", "venue_address": "Via Regina, Lenno, Lake Como", "description": "Black tie optional."},
                {"event_type": "Reception", "title": "Lakeside Champagne Banquet", "event_date": "2027-09-04", "start_time": "19:30", "end_time": "00:30", "venue_name": "Grand Hotel Tremezzo", "venue_address": "Via Regina 8, Tremezzina", "description": "Candlelit dinner, live jazz, and boat farewell."},
            ],
        },
    },
    {
        "category_slug": "engagement",
        "name": "Twilight Ring & Promise",
        "slug": "twilight-ring-promise",
        "description": "Velvet plum & soft blush rose accents with intertwined ring illustrations made for joyful engagement celebrations.",
        "is_featured": False,
        "style": {
            "primaryColor": "#5B2148",
            "secondaryColor": "#D98CB3",
            "backgroundColor": "#FCF7FA",
            "surfaceColor": "#FFFFFF",
            "textColor": "#2E1526",
            "mutedColor": "#7B5B70",
            "headingFont": "Prata",
            "bodyFont": "Inter",
            "accentFont": "Great Vibes",
            "motif": "intertwined-rings",
            "borderStyle": "delicate-ribbon",
            "layoutVariant": "classic-centered",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Daniel Kim",
            "bride_name": "Maya Kapoor",
            "groom_parents": "Mr. Sung & Mrs. Eunice Kim",
            "bride_parents": "Mr. Vikram & Mrs. Priya Kapoor",
            "wedding_title": "Our Engagement Soirée",
            "couple_intro": "She said yes! Join us to raise a glass as we celebrate our promise.",
            "custom_message": "Before the wedding planning begins, let's dance, laugh, and celebrate together.",
            "wedding_date": "2027-04-17",
            "story": "One snowy evening in Central Park, a velvet box, and the easiest yes ever.",
            "events": [
                {"event_type": "Engagement", "title": "Ring Ceremony & Cocktails", "event_date": "2027-04-17", "start_time": "18:30", "end_time": "22:30", "venue_name": "The Glass Atrium", "venue_address": "350 Madison Ave, New York", "description": "Cocktail chic attire and grazing table."},
            ],
        },
    },
    {
        "category_slug": "anniversary",
        "name": "Golden Jubilee Keepsake",
        "slug": "golden-jubilee-keepsake",
        "description": "Warm amber bronze, liquid gold laurel wreaths, and classic parchment styling honoring milestone wedding anniversaries.",
        "is_featured": False,
        "style": {
            "primaryColor": "#784418",
            "secondaryColor": "#D4A017",
            "backgroundColor": "#FEFBF2",
            "surfaceColor": "#FFFFFF",
            "textColor": "#2E1E10",
            "mutedColor": "#7C6652",
            "headingFont": "Cormorant Garamond",
            "bodyFont": "Plus Jakarta Sans",
            "accentFont": "Alex Brush",
            "motif": "laurel-wreath",
            "borderStyle": "embossed-classic",
            "layoutVariant": "heritage-framed",
            "showIllustrations": True,
        },
        "sample": {
            "groom_name": "Robert Thornton",
            "bride_name": "Evelyn Thornton",
            "groom_parents": "Hosted by Their Children & Grandchildren",
            "bride_parents": "25 Years of Grace & Laughter",
            "wedding_title": "Silver & Gold Anniversary",
            "couple_intro": "Twenty-five luminous years of shared adventures, unwavering kindness, and family warmth.",
            "custom_message": "Join our family for an evening of stories, dinner, and champagne toasts honoring Robert & Evelyn.",
            "wedding_date": "2027-10-09",
            "story": "Married in October 2002, their home has been a sanctuary of music, hospitality, and enduring love.",
            "events": [
                {"event_type": "Reception", "title": "Anniversary Vow Renewal & Dinner", "event_date": "2027-10-09", "start_time": "18:00", "end_time": "22:00", "venue_name": "The Oakwood Manor", "venue_address": "12 Manor Drive, Richmond", "description": "Champagne toast at 6:30 PM followed by dinner."},
            ],
        },
    },
]


def _build_default_template_pages(tpl: Dict[str, Any]) -> List[Dict[str, Any]]:
    style = tpl["style"]
    sample = tpl["sample"]
    bg_main = {"color": style["backgroundColor"], "pattern": style["motif"], "opacity": 0.12}
    bg_alt = {"color": style["surfaceColor"], "pattern": style["motif"], "opacity": 0.08}

    return [
        {
            "page_order": 1,
            "page_type": "cover",
            "title": "Wedding Cover",
            "background_json": bg_main,
            "layout_json": {
                "subtitle": "Together With Their Families",
                "title": sample["wedding_title"],
                "groom_name": sample["groom_name"],
                "bride_name": sample["bride_name"],
                "date_label": sample["wedding_date"],
                "footer_note": "Save the Date • Scroll or Swipe to Explore",
                "alignment": "center",
                "spacing": "comfortable",
                "show_illustration": True,
            },
        },
        {
            "page_order": 2,
            "page_type": "message",
            "title": "Invitation Message",
            "background_json": bg_alt,
            "layout_json": {
                "heading": "Cordially Invited",
                "groom_parents": sample["groom_parents"],
                "bride_parents": sample["bride_parents"],
                "announcement": sample["custom_message"],
                "blessing_quote": "Love is patient, love is kind, and joy multiplies when shared with those we cherish.",
                "alignment": "center",
                "spacing": "comfortable",
                "show_illustration": True,
            },
        },
        {
            "page_order": 3,
            "page_type": "events",
            "title": "Event Schedule",
            "background_json": bg_main,
            "layout_json": {
                "heading": "Wedding Celebrations",
                "subheading": "Dates, Timings & Venues",
                "events": sample["events"],
                "alignment": "center",
                "spacing": "comfortable",
                "show_illustration": True,
            },
        },
        {
            "page_order": 4,
            "page_type": "story",
            "title": "Couple Story",
            "background_json": bg_alt,
            "layout_json": {
                "heading": "Our Story",
                "intro": sample["couple_intro"],
                "story_body": sample["story"],
                "milestones": [
                    {"year": "First Met", "caption": "An unexpected conversation that felt like home."},
                    {"year": "The Proposal", "caption": "A golden evening and an unforgettable yes."},
                    {"year": "Forever Begins", "caption": "Celebrating our vows with our favorite people."},
                ],
                "alignment": "center",
                "spacing": "comfortable",
                "show_illustration": True,
            },
        },
        {
            "page_order": 5,
            "page_type": "gallery_rsvp",
            "title": "Gallery and RSVP",
            "background_json": bg_main,
            "layout_json": {
                "heading": "Memories & RSVP",
                "rsvp_prompt": "Kindly confirm your attendance and leave a heartfelt blessing for the couple.",
                "wishes_heading": "Guest Wishes & Blessings",
                "show_gallery": True,
                "show_rsvp": True,
                "show_wishes": True,
                "alignment": "center",
                "spacing": "comfortable",
                "show_illustration": True,
            },
        },
    ]


SETTINGS_DATA = [
    {
        "setting_key": "brand",
        "description": "Core WEDLY brand, logo, favicon, and footer settings",
        "setting_value_json": {
            "name": "WEDLY",
            "tagline": "Create Your Beautiful Wedding Story",
            "logo_url": "",
            "favicon_url": "",
            "support_email": "concierge@wedly.app",
            "footer_text": "Bespoke illustrated digital wedding invitations designed with South Asian & Bengali heritage warmth and modern ease.",
            "allow_registrations": True,
            "maintenance_mode": False,
        },
    },
    {
        "setting_key": "seo",
        "description": "Default website SEO & social metadata",
        "setting_value_json": {
            "default_title": "WEDLY — Your Love Story, Beautifully Invited",
            "default_description": "Create, customize, share, and download beautiful digital wedding invitations for free on WEDLY.",
            "default_og_image": "",
        },
    },
    {
        "setting_key": "social",
        "description": "Public social and footer links",
        "setting_value_json": {
            "instagram": "https://instagram.com",
            "pinterest": "https://pinterest.com",
            "twitter": "https://x.com",
        },
    },
]

TESTIMONIALS_DATA = [
    {
        "couple_name": "Aarav & Raima",
        "location": "Kolkata & London",
        "quote": "Seeing the illustrated Subho Drishti couple on warm ivory paper brought tears to my mother's eyes. Every relative asked who designed our card.",
        "rating": 5,
        "sort_order": 1,
    },
    {
        "couple_name": "Subhojit & Tithi",
        "location": "Dhaka, Bangladesh",
        "quote": "The Bengali font rendering and separate illustrated cards for Gaye Holud, Bibaho, and Reception felt truly crafted for our family.",
        "rating": 5,
        "sort_order": 2,
    },
    {
        "couple_name": "Zayn & Amina",
        "location": "London, UK",
        "quote": "Guests loved the mobile countdown and instant Google Maps pins. Tracking 220 RSVPs was effortless.",
        "rating": 5,
        "sort_order": 3,
    },
]

FAQ_DATA = [
    {
        "question": "Can I write my wedding invitation in Bengali script?",
        "answer": "Yes! WEDLY includes Noto Serif Bengali and Hind Siliguri fonts so Bengali text renders beautifully across mobile and desktop.",
        "sort_order": 1,
    },
    {
        "question": "Do guests need an account to RSVP or send wishes?",
        "answer": "No account is needed. Guests open your /invite/slug link, enjoy the animated opening card, and submit their RSVP or blessing immediately.",
        "sort_order": 2,
    },
    {
        "question": "Can I add multiple ceremonies like Haldi, Mehendi, and Reception?",
        "answer": "Yes. Each event gets its own illustrated stationery card with date, timings, venue, Google Maps directions, and Add to Calendar.",
        "sort_order": 3,
    },
    {
        "question": "Can I download the invitation as a PDF or image for free?",
        "answer": "Yes! WEDLY is 100% free. Both the Studio Editor and public invitation support high-resolution PDF export as well as PNG and JPG downloads with zero watermarks.",
        "sort_order": 4,
    },
]

WEBSITE_CONTENT_DATA = [
    {
        "section_key": "hero",
        "title": "Your Love Story, Beautifully Invited.",
        "subtitle": "Illustrated Digital Wedding Invitations · 100% Free",
        "body": "Craft heirloom Bengali, South Asian, and modern wedding invitation suites in minutes. Share live RSVP cards with family on WhatsApp and download print-ready keepsakes for free.",
        "content_json": {
            "primary_cta": "Create Your Invitation",
            "secondary_cta": "Explore Templates",
        },
    },
    {
        "section_key": "how_it_works",
        "title": "How WEDLY Works",
        "subtitle": "Simple & Joyful",
        "body": "Design, share, and track guest responses in three calm steps.",
        "content_json": {
            "steps": [
                {"step": "01", "title": "Select an Illustrated Suite", "description": "Choose from curated Bengali, South Asian, Royal, Floral, and Modern wedding suites."},
                {"step": "02", "title": "Customize Text & Artwork", "description": "Personalize couple details in English or Bengali, add ceremony schedules, photos, and floral motifs."},
                {"step": "03", "title": "Share & Collect RSVPs", "description": "Publish your mobile-first invitation link, share on WhatsApp, and export keepsake PDFs."},
            ]
        },
    },
    {
        "section_key": "features",
        "title": "Everything You Need to Celebrate",
        "subtitle": "Studio Capabilities",
        "body": "All features are freely unlocked for every couple.",
        "content_json": {},
    },
    {
        "section_key": "about",
        "title": "About WEDLY",
        "subtitle": "Handcrafted Cultural Stationery for Modern Couples",
        "body": "WEDLY was created so couples everywhere can design warm, deeply personal wedding invitations honoring Bengali and South Asian artistic traditions—completely free of paywalls, watermarks, or complicated software.",
        "content_json": {},
    },
    {
        "section_key": "contact",
        "title": "Contact WEDLY",
        "subtitle": "We Would Love to Hear From You",
        "body": "Have questions about custom templates, Bengali typography, or event RSVPs? Reach out to our support team by email and we will gladly help you prepare for your celebration.",
        "content_json": {},
    },
    {
        "section_key": "terms",
        "title": "Terms and Conditions",
        "subtitle": "Last Updated: December 2026",
        "body": "WEDLY provides free digital wedding invitation design, hosting, RSVP tracking, and export services. Couples retain ownership of their uploaded photos and invitation text, and agree not to publish unlawful, abusive, or spam content on public invitation URLs.",
        "content_json": {},
    },
    {
        "section_key": "privacy",
        "title": "Privacy Policy",
        "subtitle": "Respecting Couple & Guest Privacy",
        "body": "We collect only the information needed to host your invitations, manage guest RSVPs, and track aggregated anonymous page visits. Passwords are securely hashed, guest contact details remain visible only to the invitation owner, and you may delete your account at any time.",
        "content_json": {},
    },
]

SYSTEM_DESIGN_ASSETS: List[Dict[str, Any]] = [
    # Wedding Illustrations
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Bengali Bride & Groom (Subho Drishti)", "svg_key": "bengali-wedding", "tags_json": ["bengali", "bride", "groom", "couple", "traditional"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Bengali Bride Portrait", "svg_key": "bengali-bride", "tags_json": ["bengali", "bride", "saree", "mukut"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Bengali Groom Portrait", "svg_key": "bengali-groom", "tags_json": ["bengali", "groom", "topor", "panjabi"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Bride & Groom Standing Together", "svg_key": "bride-groom-standing", "tags_json": ["couple", "bride", "groom", "standing"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Couple Sitting Together", "svg_key": "bride-groom-sitting", "tags_json": ["couple", "sitting", "ceremony"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Couple Floral Cameo Portrait", "svg_key": "couple-portrait", "tags_json": ["portrait", "cameo", "floral"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Traditional Wedding Ceremony Mandap", "svg_key": "wedding-ceremony", "tags_json": ["mandap", "ceremony", "ritual"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Couple on Floral Bicycle", "svg_key": "couple-bicycle", "tags_json": ["bicycle", "romantic", "story"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Mehendi Ceremony Ritual", "svg_key": "mehendi-ceremony", "tags_json": ["mehendi", "henna", "ritual"]},
    {"asset_type": "illustration", "category": "Wedding Illustrations", "name": "Haldi Ceremony Marigold Urli", "svg_key": "haldi-ceremony", "tags_json": ["haldi", "holud", "marigold", "ritual"]},
    # Floral Decorations
    {"asset_type": "decoration", "category": "Floral Decorations", "name": "Botanical Floral Corner", "svg_key": "floral-corner", "tags_json": ["floral", "corner", "frame"]},
    {"asset_type": "decoration", "category": "Floral Decorations", "name": "Rose Cluster Ornament", "svg_key": "rose-cluster", "tags_json": ["rose", "flower", "romantic"]},
    {"asset_type": "decoration", "category": "Floral Decorations", "name": "Sacred Lotus Blossom", "svg_key": "lotus-flower", "tags_json": ["lotus", "flower", "hindu", "bengali"]},
    {"asset_type": "decoration", "category": "Floral Decorations", "name": "Olive & Gold Leaves", "svg_key": "leaf-sprig", "tags_json": ["leaves", "botanical", "minimal"]},
    {"asset_type": "decoration", "category": "Floral Decorations", "name": "Floral Arch Frame", "svg_key": "floral-frame", "tags_json": ["floral", "frame", "border"]},
    {"asset_type": "decoration", "category": "Floral Decorations", "name": "Blossom Divider Border", "svg_key": "flower-border", "tags_json": ["flower", "border", "divider"]},
    # Traditional Elements
    {"asset_type": "decoration", "category": "Traditional Elements", "name": "Shonar Bangla Alpana Lotus", "svg_key": "alpana-pattern", "tags_json": ["alpana", "bengali", "traditional"]},
    {"asset_type": "decoration", "category": "Traditional Elements", "name": "Sacred Kalash & Rings", "svg_key": "wedding-ornaments", "tags_json": ["ornaments", "rings", "kalash"]},
    {"asset_type": "decoration", "category": "Traditional Elements", "name": "Royal Jharokha Motif", "svg_key": "mughal-jharokha", "tags_json": ["royal", "arch", "motif"]},
    {"asset_type": "decoration", "category": "Traditional Elements", "name": "Geometric Mandala Medallion", "svg_key": "mandala-pattern", "tags_json": ["mandala", "traditional", "islamic", "hindu"]},
    {"asset_type": "decoration", "category": "Traditional Elements", "name": "Ornate Gold Corner Border", "svg_key": "ornate-border", "tags_json": ["border", "gold", "frame"]},
    # General Elements
    {"asset_type": "decoration", "category": "General Elements", "name": "Delicate Wedding Heart", "svg_key": "heart-ornament", "tags_json": ["heart", "love"]},
    {"asset_type": "decoration", "category": "General Elements", "name": "Sparkle Star Crest", "svg_key": "star-ornament", "tags_json": ["star", "sparkle"]},
    {"asset_type": "decoration", "category": "General Elements", "name": "Floral Line Separator", "svg_key": "floral-divider", "tags_json": ["line", "separator", "divider"]},
]


def seed_initial_data(db: Session) -> None:
    # 1. Seed Categories
    category_map: Dict[str, TemplateCategory] = {}
    for cat_data in CATEGORIES_DATA:
        existing = db.query(TemplateCategory).filter(TemplateCategory.slug == cat_data["slug"]).first()
        if not existing:
            existing = TemplateCategory(**cat_data)
            db.add(existing)
            db.flush()
        category_map[cat_data["slug"]] = existing

    # 2. Seed 12+ Unique Templates
    for tpl_data in TEMPLATES_DATA:
        existing_tpl = db.query(Template).filter(Template.slug == tpl_data["slug"]).first()
        if not existing_tpl:
            category = category_map[tpl_data["category_slug"]]
            tpl = Template(
                category_id=category.id,
                name=tpl_data["name"],
                slug=tpl_data["slug"],
                description=tpl_data["description"],
                thumbnail_url="",
                preview_config_json=tpl_data["sample"],
                style_metadata_json=tpl_data["style"],
                is_published=True,
                is_featured=tpl_data["is_featured"],
            )
            db.add(tpl)
            db.flush()

            for page_data in _build_default_template_pages(tpl_data):
                db.add(TemplatePage(template_id=tpl.id, **page_data))

    # 3. Seed Website Settings
    for setting_data in SETTINGS_DATA:
        existing_setting = (
            db.query(WebsiteSetting)
            .filter(WebsiteSetting.setting_key == setting_data["setting_key"])
            .first()
        )
        if not existing_setting:
            db.add(WebsiteSetting(**setting_data))

    # 3b. Seed Testimonials, FAQ & Website CMS Content
    if db.query(Testimonial).count() == 0:
        for t_data in TESTIMONIALS_DATA:
            db.add(Testimonial(is_published=True, **t_data))
    if db.query(FaqItem).count() == 0:
        for f_data in FAQ_DATA:
            db.add(FaqItem(is_published=True, **f_data))
    for c_data in WEBSITE_CONTENT_DATA:
        existing_content = (
            db.query(WebsiteContent)
            .filter(WebsiteContent.section_key == c_data["section_key"])
            .first()
        )
        if not existing_content:
            db.add(WebsiteContent(**c_data))

    # 5. Seed System Design Assets (Dynamic Element Library)
    for asset_data in SYSTEM_DESIGN_ASSETS:
        existing_asset = (
            db.query(DesignAsset)
            .filter(DesignAsset.is_system == True, DesignAsset.svg_key == asset_data["svg_key"])  # noqa: E712
            .first()
        )
        if not existing_asset:
            db.add(DesignAsset(is_system=True, is_active=True, **asset_data))

    # 5. Seed Admin User strictly from environment variables (never hardcoded password)
    if settings.ADMIN_EMAIL and settings.ADMIN_PASSWORD:
        admin_email = settings.ADMIN_EMAIL.strip().lower()
        existing_admin = db.query(User).filter(User.email == admin_email).first()
        if not existing_admin:
            admin_user = User(
                email=admin_email,
                hashed_password=hash_password(settings.ADMIN_PASSWORD),
                full_name=settings.ADMIN_NAME or "WEDLY Administrator",
                role="admin",
                is_active=True,
                is_verified=True,
            )
            db.add(admin_user)
            db.flush()
            db.add(UserProfile(user_id=admin_user.id))
            logger.info("Provisioned admin user '%s' from environment configuration.", admin_email)

    db.commit()
    logger.info("Database initial seed verification complete.")
