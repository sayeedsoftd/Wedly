import { resolveCoverIllustration, resolveEventIllustration } from '../components/invitation/WeddingIllustrations'

export const CANVAS_PRESETS = [
  { id: 'portrait', label: 'Portrait Invite (420 × 620)', width: 420, height: 620 },
  { id: 'landscape', label: 'Landscape Card (560 × 396)', width: 560, height: 396 },
  { id: 'mobile', label: 'Mobile Story (390 × 690)', width: 390, height: 690 },
  { id: 'classic', label: 'Classic Card (450 × 600)', width: 450, height: 600 },
  { id: 'square', label: 'Square Post (500 × 500)', width: 500, height: 500 },
]

export const TEMPLATE_ELEMENT_KINDS = [
  { value: 'editable_text', label: 'Editable Text', defaultEditable: true },
  { value: 'editable_image', label: 'Editable Image', defaultEditable: true },
  { value: 'editable_date', label: 'Editable Date', defaultEditable: true },
  { value: 'editable_time', label: 'Editable Time', defaultEditable: true },
  { value: 'editable_venue', label: 'Editable Venue', defaultEditable: true },
  { value: 'editable_color', label: 'Editable Color', defaultEditable: true },
  { value: 'decorative_element', label: 'Decorative Element', defaultEditable: false },
  { value: 'static_background', label: 'Static Background', defaultEditable: false },
  { value: 'static_image', label: 'Static Image', defaultEditable: false },
  { value: 'user_gallery', label: 'User Gallery (4 Photos)', defaultEditable: true },
]

export function isElementEditableForMode(el, mode = 'invitation') {
  if (!el) return false
  if (mode === 'template') return true
  if (el.editable === false) return false
  if (el.elementKind === 'static_background' || el.elementKind === 'static_image') return false
  return true
}

export const TEMPLATE_FIELD_PRESETS = [
  {
    id: 'groom_name',
    title: 'Groom Name',
    hint: 'Editable couple field',
    build: () =>
      createTextElement('heading', {
        name: 'Groom Name',
        label: 'Groom Name',
        elementKind: 'editable_text',
        editable: true,
        required: true,
        maxLength: 60,
        text: 'Groom Name',
        x: 60,
        y: 160,
        width: 300,
        height: 44,
        fontSize: 28,
      }),
  },
  {
    id: 'bride_name',
    title: 'Bride Name',
    hint: 'Editable couple field',
    build: () =>
      createTextElement('heading', {
        name: 'Bride Name',
        label: 'Bride Name',
        elementKind: 'editable_text',
        editable: true,
        required: true,
        maxLength: 60,
        text: 'Bride Name',
        x: 60,
        y: 220,
        width: 300,
        height: 44,
        fontSize: 28,
      }),
  },
  {
    id: 'wedding_date',
    title: 'Wedding Date',
    hint: 'Editable date field',
    build: () =>
      createTextElement('subheading', {
        name: 'Wedding Date',
        label: 'Wedding Date',
        elementKind: 'editable_date',
        editable: true,
        required: true,
        maxLength: 40,
        text: '2027-11-20',
        x: 70,
        y: 290,
        width: 280,
        height: 32,
        fontSize: 15,
        color: '#782B3A',
      }),
  },
  {
    id: 'wedding_time',
    title: 'Wedding Time',
    hint: 'Editable time field',
    build: () =>
      createTextElement('paragraph', {
        name: 'Wedding Time',
        label: 'Wedding Time',
        elementKind: 'editable_time',
        editable: true,
        required: false,
        maxLength: 30,
        text: '6:30 PM Onwards',
        x: 70,
        y: 330,
        width: 280,
        height: 28,
        fontSize: 13,
      }),
  },
  {
    id: 'venue',
    title: 'Venue & Address',
    hint: 'Editable venue field',
    build: () =>
      createTextElement('paragraph', {
        name: 'Venue',
        label: 'Wedding Venue',
        elementKind: 'editable_venue',
        editable: true,
        required: true,
        maxLength: 160,
        text: 'Grand Ballroom · Royal Heritage Palace',
        x: 56,
        y: 370,
        width: 308,
        height: 52,
        fontSize: 13,
      }),
  },
  {
    id: 'family_names',
    title: 'Family Names',
    hint: 'Parents & hosts',
    build: () =>
      createTextElement('paragraph', {
        name: 'Family Names',
        label: 'Family Names',
        elementKind: 'editable_text',
        editable: true,
        required: false,
        maxLength: 180,
        text: 'Together with both families',
        x: 56,
        y: 110,
        width: 308,
        height: 40,
        fontSize: 13,
      }),
  },
  {
    id: 'invite_message',
    title: 'Invitation Message',
    hint: 'Editable copy block',
    build: () =>
      createTextElement('paragraph', {
        name: 'Invitation Message',
        label: 'Invitation Message',
        elementKind: 'editable_text',
        editable: true,
        required: false,
        maxLength: 320,
        text: 'Request the honor of your presence and blessings.',
        x: 56,
        y: 430,
        width: 308,
        height: 68,
        fontSize: 13,
      }),
  },
  {
    id: 'gallery_slot',
    title: 'User Gallery (4 Photos)',
    hint: 'Couple gallery slot',
    build: () =>
      createGalleryElement({
        label: 'Couple Photo Gallery',
        elementKind: 'user_gallery',
        editable: true,
      }),
  },
]

export const EDITOR_FONTS = [
  { label: 'Playfair Display (Serif)', value: 'Playfair Display' },
  { label: 'Cormorant Garamond (Editorial)', value: 'Cormorant Garamond' },
  { label: 'Noto Serif Bengali (বাংলা)', value: 'Noto Serif Bengali' },
  { label: 'Noto Sans Bengali (বাংলা)', value: 'Noto Sans Bengali' },
  { label: 'Hind Siliguri (বাংলা)', value: 'Hind Siliguri' },
  { label: 'Lato (Sans)', value: 'Lato' },
  { label: 'Poppins (Modern Sans)', value: 'Poppins' },
  { label: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans' },
  { label: 'Cinzel (Regal)', value: 'Cinzel' },
  { label: 'Great Vibes (Script)', value: 'Great Vibes' },
  { label: 'Alex Brush (Calligraphy)', value: 'Alex Brush' },
]

export const SOLID_BACKGROUNDS = [
  { label: 'Warm Ivory', value: '#FFF9F1' },
  { label: 'Champagne', value: '#F3E5C9' },
  { label: 'Soft Blush', value: '#F4DFDF' },
  { label: 'Crisp White', value: '#FFFFFF' },
  { label: 'Deep Burgundy', value: '#782B3A' },
  { label: 'Royal Navy', value: '#1B263B' },
  { label: 'Emerald Pine', value: '#134E4A' },
]

export const GRADIENT_BACKGROUNDS = [
  { label: 'Ivory Champagne Mist', value: 'linear-gradient(160deg, #FFF9F1 0%, #F3E5C9 100%)' },
  { label: 'Blush Rosewater', value: 'linear-gradient(160deg, #FFF9F1 0%, #F4DFDF 100%)' },
  { label: 'Royal Burgundy Velvet', value: 'linear-gradient(155deg, #5C1F30 0%, #782B3A 100%)' },
  { label: 'Golden Sunset', value: 'linear-gradient(150deg, #FFF8EE 0%, #F2D8A7 100%)' },
]

export const PATTERN_OPTIONS = [
  { label: 'None', value: 'none' },
  { label: 'Delicate Polka Gold', value: 'dots' },
  { label: 'Alpana Diagonal Lattice', value: 'lattice' },
  { label: 'Floral Corner Frame', value: 'floral-corners' },
  { label: 'Double Antique Border', value: 'double-border' },
]

export const SHAPE_ITEMS = [
  { shapeType: 'rect', name: 'Soft Frame Card', width: 220, height: 120 },
  { shapeType: 'circle', name: 'Circle Crest', width: 120, height: 120 },
  { shapeType: 'line', name: 'Gold Rule Line', width: 200, height: 16 },
  { shapeType: 'heart', name: 'Heart Shape', width: 80, height: 80 },
  { shapeType: 'star', name: 'Star Crest', width: 80, height: 80 },
]

export function createElementId(prefix = 'el') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function createTextElement(preset = 'paragraph', overrides = {}) {
  const configs = {
    heading: {
      name: 'Heading',
      text: 'Couple Names',
      fontSize: 32,
      fontWeight: 700,
      fontFamily: 'Playfair Display',
      width: 300,
      height: 54,
      color: '#782B3A',
    },
    subheading: {
      name: 'Subheading',
      text: 'Together With Their Families',
      fontSize: 16,
      fontWeight: 600,
      fontFamily: 'Cormorant Garamond',
      width: 280,
      height: 36,
      color: '#C6A15B',
    },
    paragraph: {
      name: 'Paragraph',
      text: 'We joyfully invite you to bless and celebrate our wedding ceremony.',
      fontSize: 14,
      fontWeight: 400,
      fontFamily: 'Plus Jakarta Sans',
      width: 300,
      height: 68,
      color: '#352A29',
    },
    custom: {
      name: 'Bengali / Custom Text',
      text: 'শুভ বিবাহ · Save the Date',
      fontSize: 18,
      fontWeight: 600,
      fontFamily: 'Noto Serif Bengali',
      width: 280,
      height: 44,
      color: '#782B3A',
    },
  }
  const base = configs[preset] || configs.paragraph
  return {
    id: createElementId('txt'),
    type: 'text',
    name: base.name,
    x: 60,
    y: 240,
    width: base.width,
    height: base.height,
    rotation: 0,
    zIndex: 10,
    visible: true,
    locked: false,
    editable: true,
    elementKind: 'editable_text',
    label: base.name,
    opacity: 1,
    text: base.text,
    fontFamily: base.fontFamily,
    fontSize: base.fontSize,
    fontWeight: base.fontWeight,
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'center',
    color: base.color,
    lineHeight: 1.35,
    letterSpacing: 0,
    textTransform: 'none',
    ...overrides,
  }
}

export function createImageElement(url, name = 'Photo', overrides = {}) {
  return {
    id: createElementId('img'),
    type: 'image',
    name,
    x: 100,
    y: 160,
    width: 220,
    height: 220,
    rotation: 0,
    zIndex: 8,
    visible: true,
    locked: false,
    editable: true,
    elementKind: 'editable_image',
    label: name,
    opacity: 1,
    url,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#C6A15B',
    objectFit: 'cover',
    crop: null,
    ...overrides,
  }
}

export function createIllustrationElement(scene, name = 'Wedding Illustration', overrides = {}) {
  return {
    id: createElementId('ill'),
    type: 'illustration',
    name,
    x: 100,
    y: 110,
    width: 220,
    height: 200,
    rotation: 0,
    zIndex: 6,
    visible: true,
    locked: false,
    editable: true,
    elementKind: 'user_gallery',
    label: '4-Photo Wedding Gallery',
    opacity: 1,
    svgKey: scene,
    primaryColor: '#782B3A',
    secondaryColor: '#C6A15B',
    ...overrides,
  }
}

export function createDecorationElement(svgKey, name = 'Decoration', overrides = {}) {
  return {
    id: createElementId('dec'),
    type: 'decoration',
    name,
    x: 150,
    y: 220,
    width: 120,
    height: 120,
    rotation: 0,
    zIndex: 5,
    visible: true,
    locked: false,
    opacity: 1,
    svgKey,
    primaryColor: '#782B3A',
    secondaryColor: '#C6A15B',
    ...overrides,
  }
}

export function createShapeElement(shapeType = 'rect', name = 'Shape', overrides = {}) {
  const isLine = shapeType === 'line'
  return {
    id: createElementId('shp'),
    type: 'shape',
    name,
    x: 110,
    y: 250,
    width: isLine ? 200 : 140,
    height: isLine ? 12 : 140,
    rotation: 0,
    zIndex: 4,
    visible: true,
    locked: false,
    opacity: 1,
    shapeType,
    fillColor: isLine ? 'transparent' : '#F3E5C9',
    strokeColor: '#C6A15B',
    strokeWidth: 2,
    borderRadius: shapeType === 'rect' ? 14 : 0,
    ...overrides,
  }
}

export function createGalleryElement(overrides = {}) {
  return {
    id: createElementId('gal'),
    type: 'gallery',
    name: '4-Photo Wedding Gallery',
    x: 56,
    y: 128,
    width: 308,
    height: 290,
    rotation: 0,
    zIndex: 6,
    visible: true,
    locked: false,
    editable: true,
    elementKind: 'user_gallery',
    label: '4-Photo Wedding Gallery',
    opacity: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#C6A15B',
    objectFit: 'cover',
    objectPosition: 'center center',
    spacing: 8,
    ...overrides,
  }
}

export function hydratePageElements(invitation, page) {
  const existing = page?.content_json?.elements
  if (Array.isArray(existing) && existing.length > 0) {
    return existing
  }

  const theme = invitation?.theme_config_json || {}
  const design = invitation?.design_json || {}
  const content = page?.content_json || page?.layout_json || {}
  const primary = theme.primaryColor || '#782B3A'
  const gold = theme.secondaryColor || '#C6A15B'
  const textCol = theme.textColor || '#352A29'
  const muted = theme.mutedColor || '#6E5B58'
  const headingFont = theme.headingFont || 'Playfair Display'
  const bodyFont = theme.bodyFont || 'Plus Jakarta Sans'
  const accentFont = theme.accentFont || 'Great Vibes'
  const groom = invitation?.groom_name || content.groom_name || 'Groom'
  const bride = invitation?.bride_name || content.bride_name || 'Bride'
  const pageType = page?.page_type || 'cover'

  if (pageType === 'cover') {
    const coverScene = resolveCoverIllustration(theme.motif, design.coverIllustration)
    return [
      createDecorationElement('floral-frame', 'Floral Border Frame', { x: 16, y: 16, width: 388, height: 588, zIndex: 1, primaryColor: primary, secondaryColor: gold }),
      createTextElement('subheading', { name: 'Subtitle', text: content.subtitle || 'TOGETHER WITH THEIR FAMILIES', x: 56, y: 60, width: 308, height: 28, fontSize: 11, letterSpacing: 2.5, color: gold, zIndex: 5 }),
      createIllustrationElement(coverScene, 'Couple Illustration', { x: 80, y: 94, width: 260, height: 198, primaryColor: primary, secondaryColor: gold, zIndex: 4 }),
      createTextElement('heading', { name: 'Groom Name', text: groom, x: 56, y: 306, width: 308, height: 46, fontSize: 30, fontFamily: headingFont, color: primary, zIndex: 6 }),
      createTextElement('subheading', { name: 'Ampersand', text: '&', x: 170, y: 352, width: 80, height: 32, fontSize: 24, fontFamily: accentFont, color: gold, zIndex: 6 }),
      createTextElement('heading', { name: 'Bride Name', text: bride, x: 56, y: 386, width: 308, height: 46, fontSize: 30, fontFamily: headingFont, color: primary, zIndex: 6 }),
      createDecorationElement('floral-divider', 'Floral Divider', { x: 110, y: 440, width: 200, height: 28, primaryColor: primary, secondaryColor: gold, zIndex: 5 }),
      createTextElement('subheading', { name: 'Wedding Title', text: invitation?.wedding_title || 'The Wedding Celebration', x: 56, y: 476, width: 308, height: 30, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase', color: textCol, zIndex: 6 }),
      createTextElement('paragraph', { name: 'Wedding Date', text: invitation?.wedding_date || content.date_label || 'Save the Date', x: 70, y: 514, width: 280, height: 28, fontSize: 13, fontFamily: bodyFont, color: muted, zIndex: 6 }),
    ]
  }

  if (pageType === 'message') {
    return [
      createDecorationElement('floral-frame', 'Page Frame', { x: 16, y: 16, width: 388, height: 588, zIndex: 1, primaryColor: primary, secondaryColor: gold }),
      createDecorationElement('heart-ornament', 'Heart Crest', { x: 188, y: 60, width: 44, height: 44, primaryColor: primary, secondaryColor: gold, zIndex: 4 }),
      createTextElement('subheading', { name: 'Invitation Heading', text: content.heading || 'With Blessings of Our Families', x: 56, y: 114, width: 308, height: 30, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: gold, zIndex: 5 }),
      createTextElement('paragraph', { name: "Bride's Parents", text: invitation?.bride_parents || content.bride_parents || "Bride's Parents", x: 56, y: 160, width: 308, height: 46, fontSize: 15, fontFamily: headingFont, color: primary, zIndex: 5 }),
      createTextElement('paragraph', { name: 'Together With', text: 'together with', x: 110, y: 210, width: 200, height: 24, fontSize: 11, textTransform: 'uppercase', letterSpacing: 2, color: gold, zIndex: 5 }),
      createTextElement('paragraph', { name: "Groom's Parents", text: invitation?.groom_parents || content.groom_parents || "Groom's Parents", x: 56, y: 240, width: 308, height: 46, fontSize: 15, fontFamily: headingFont, color: primary, zIndex: 5 }),
      createDecorationElement('floral-divider', 'Divider', { x: 110, y: 302, width: 200, height: 26, primaryColor: primary, secondaryColor: gold, zIndex: 4 }),
      createTextElement('heading', { name: 'Couple Title', text: `${groom} & ${bride}`, x: 56, y: 342, width: 308, height: 44, fontSize: 25, fontFamily: headingFont, color: primary, zIndex: 6 }),
      createTextElement('paragraph', { name: 'Invitation Message', text: invitation?.custom_message || content.announcement || 'Request the honor of your presence.', x: 56, y: 400, width: 308, height: 116, fontSize: 13.5, fontFamily: bodyFont, color: textCol, zIndex: 6 }),
    ]
  }

  if (pageType === 'events') {
    const evs = invitation?.events || content.events || []
    const firstEv = evs[0] || { event_type: 'Wedding Ceremony', title: 'Wedding Ceremony', event_date: invitation?.wedding_date || '', venue_name: 'Grand Venue' }
    const secondEv = evs[1]
    const els = [
      createDecorationElement('floral-frame', 'Page Frame', { x: 16, y: 16, width: 388, height: 588, zIndex: 1, primaryColor: primary, secondaryColor: gold }),
      createTextElement('subheading', { name: 'Schedule Eyebrow', text: content.subheading || 'Celebration Itinerary', x: 60, y: 60, width: 300, height: 24, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: gold, zIndex: 5 }),
      createTextElement('heading', { name: 'Events Heading', text: content.heading || 'Wedding Events', x: 56, y: 88, width: 308, height: 38, fontSize: 24, fontFamily: headingFont, color: primary, zIndex: 5 }),
      createIllustrationElement(resolveEventIllustration(firstEv.event_type), 'Event 1 Illustration', { x: 155, y: 134, width: 110, height: 100, primaryColor: primary, secondaryColor: gold, zIndex: 4 }),
      createTextElement('subheading', { name: 'Event 1 Title', text: `${firstEv.title} (${firstEv.event_type})`, x: 56, y: 242, width: 308, height: 34, fontSize: 16, fontFamily: headingFont, color: primary, zIndex: 6 }),
      createTextElement('paragraph', { name: 'Event 1 Details', text: `${firstEv.event_date || ''} ${firstEv.start_time || ''}\n${firstEv.venue_name || ''} ${firstEv.venue_address || ''}`, x: 56, y: 280, width: 308, height: 64, fontSize: 12.5, fontFamily: bodyFont, color: muted, zIndex: 6 }),
    ]
    if (secondEv) {
      els.push(
        createDecorationElement('floral-divider', 'Divider', { x: 110, y: 356, width: 200, height: 24, primaryColor: primary, secondaryColor: gold, zIndex: 4 }),
        createTextElement('subheading', { name: 'Event 2 Title', text: `${secondEv.title} (${secondEv.event_type})`, x: 56, y: 394, width: 308, height: 34, fontSize: 16, fontFamily: headingFont, color: primary, zIndex: 6 }),
        createTextElement('paragraph', { name: 'Event 2 Details', text: `${secondEv.event_date || ''} ${secondEv.start_time || ''}\n${secondEv.venue_name || ''} ${secondEv.venue_address || ''}`, x: 56, y: 432, width: 308, height: 64, fontSize: 12.5, fontFamily: bodyFont, color: muted, zIndex: 6 })
      )
    }
    return els
  }

  if (pageType === 'story') {
    return [
      createDecorationElement('floral-frame', 'Page Frame', { x: 16, y: 16, width: 388, height: 588, zIndex: 1, primaryColor: primary, secondaryColor: gold }),
      createIllustrationElement(design.storyIllustration && design.storyIllustration !== 'auto' ? design.storyIllustration : 'couple-bicycle', 'Story Illustration', { x: 105, y: 66, width: 210, height: 170, primaryColor: primary, secondaryColor: gold, zIndex: 4 }),
      createTextElement('heading', { name: 'Story Title', text: content.heading || 'Our Love Story', x: 56, y: 252, width: 308, height: 40, fontSize: 26, fontFamily: headingFont, color: primary, zIndex: 6 }),
      createTextElement('paragraph', { name: 'Couple Intro', text: invitation?.couple_intro || content.intro || 'Two souls, one journey.', x: 56, y: 304, width: 308, height: 62, fontSize: 13.5, fontStyle: 'italic', fontFamily: headingFont, color: muted, zIndex: 6 }),
      createTextElement('paragraph', { name: 'Story Narrative', text: content.story_body || 'Every step led us to this joyous day.', x: 56, y: 378, width: 308, height: 136, fontSize: 12.5, fontFamily: bodyFont, color: textCol, zIndex: 6 }),
    ]
  }

  if (pageType === 'gallery_rsvp') {
    return [
      createDecorationElement('floral-frame', 'Page Frame', { x: 16, y: 16, width: 388, height: 588, zIndex: 1, primaryColor: primary, secondaryColor: gold }),
      createTextElement('heading', { name: 'Gallery Heading', text: content.heading || 'Memories & RSVP', x: 56, y: 64, width: 308, height: 34, fontSize: 21, fontFamily: headingFont, color: primary, zIndex: 6 }),
      createDecorationElement('floral-divider', 'Divider', { x: 115, y: 100, width: 190, height: 22, primaryColor: primary, secondaryColor: gold, zIndex: 5 }),
      createGalleryElement({ name: '4-Photo Wedding Gallery', x: 56, y: 128, width: 308, height: 290, borderColor: gold, zIndex: 6 }),
      createTextElement('paragraph', { name: 'RSVP Prompt', text: content.rsvp_prompt || content.body || 'Kindly confirm your attendance and leave a heartfelt blessing for the couple.', x: 56, y: 430, width: 308, height: 78, fontSize: 12.5, fontFamily: bodyFont, color: textCol, zIndex: 6 }),
      createDecorationElement('heart-ornament', 'Heart Crest', { x: 192, y: 514, width: 36, height: 36, primaryColor: primary, secondaryColor: gold, zIndex: 5 }),
    ]
  }

  return [
    createDecorationElement('floral-frame', 'Page Frame', { x: 16, y: 16, width: 388, height: 588, zIndex: 1, primaryColor: primary, secondaryColor: gold }),
    createDecorationElement('wedding-ornaments', 'Ornament', { x: 140, y: 80, width: 140, height: 115, primaryColor: primary, secondaryColor: gold, zIndex: 4 }),
    createTextElement('heading', { name: 'Page Heading', text: content.heading || page?.title || 'Memories & RSVP', x: 56, y: 218, width: 308, height: 40, fontSize: 24, fontFamily: headingFont, color: primary, zIndex: 6 }),
    createTextElement('paragraph', { name: 'Body Copy', text: content.body || content.rsvp_prompt || 'Kindly confirm your attendance and share your blessings.', x: 56, y: 278, width: 308, height: 120, fontSize: 13.5, fontFamily: bodyFont, color: textCol, zIndex: 6 }),
  ]
}

const FRAME_SAFE = { left: 56, right: 364, top: 62, bottom: 554, maxWidth: 308 }

function clampGalleryPageElements(elements, gold) {
  const hasGallery = elements.some((el) => el.type === 'gallery')
  const baseList = hasGallery ? elements : [...elements, createGalleryElement({ borderColor: gold, zIndex: 6 })]

  return baseList.map((el) => {
    if (el.svgKey === 'floral-frame' || el.svgKey === 'ornate-border') {
      return el
    }
    if (!hasGallery && el.type === 'decoration' && el.svgKey === 'wedding-ornaments') {
      return { ...el, visible: false }
    }

    const next = { ...el }
    // Keep horizontal bounds strictly inside dashed border [56..364]
    if (next.x < FRAME_SAFE.left) next.x = FRAME_SAFE.left
    if (next.x + next.width > FRAME_SAFE.right) {
      if (next.width > FRAME_SAFE.maxWidth) {
        next.x = FRAME_SAFE.left
        next.width = FRAME_SAFE.maxWidth
      } else {
        next.x = Math.max(FRAME_SAFE.left, FRAME_SAFE.right - next.width)
      }
    }

    if (next.type === 'gallery') {
      next.x = Math.max(FRAME_SAFE.left, next.x)
      next.width = Math.min(FRAME_SAFE.maxWidth, next.width)
      if (next.x + next.width > FRAME_SAFE.right) next.x = FRAME_SAFE.right - next.width
      if (next.y < 122) next.y = 128
      if (next.y + next.height > 426) next.height = Math.max(180, 420 - next.y)
    } else if (next.type === 'text') {
      if (next.y < FRAME_SAFE.top) {
        next.y = 64
        next.height = Math.min(next.height || 34, 36)
        if ((next.fontSize || 24) > 22) next.fontSize = 21
      } else if (!hasGallery && next.y >= 240 && next.y < 425) {
        next.y = 430
        next.height = Math.min(next.height || 78, 82)
      } else if (next.y >= 110 && next.y < 424) {
        next.y = 430
        next.height = Math.min(next.height || 78, 82)
      }
      if (next.y + next.height > FRAME_SAFE.bottom) {
        next.height = Math.max(28, FRAME_SAFE.bottom - next.y)
      }
    } else if (next.svgKey === 'floral-divider' && next.y < 98) {
      next.y = 100
      next.height = Math.min(next.height || 22, 24)
    } else if (next.svgKey === 'heart-ornament' && next.y + next.height > FRAME_SAFE.bottom) {
      next.y = Math.max(508, FRAME_SAFE.bottom - next.height)
    }
    return next
  })
}

export function ensureGalleryElementOnPages(invitation, pages = []) {
  const gold = invitation?.theme_config_json?.secondaryColor || '#C6A15B'
  return (pages || []).map((p) => {
    if (p.page_type !== 'gallery_rsvp') return p
    const existing = p?.content_json?.elements
    if (!Array.isArray(existing) || existing.length === 0) {
      // Preserve imported PDF/Image template artwork pages without injecting default overlays
      if (p?.background_json?.image_url) return p
      return {
        ...p,
        content_json: {
          ...(p.content_json || {}),
          elements: hydratePageElements(invitation, p),
        },
      }
    }
    const clamped = clampGalleryPageElements(existing, gold)
    if (JSON.stringify(clamped) === JSON.stringify(existing)) {
      return p
    }
    return {
      ...p,
      content_json: {
        ...(p.content_json || {}),
        elements: clamped,
      },
    }
  })
}

export function cloneElementsWithNewIds(elements = []) {
  return elements.map((el) => ({
    ...structuredClone(el),
    id: createElementId(el.type?.slice(0, 3) || 'el'),
  }))
}
