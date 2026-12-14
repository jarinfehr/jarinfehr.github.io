/*
  BASECAMP ARCHIVES — your trips live here.

  To add a trip: copy one { ... } block below, paste it at the end of the list,
  and change the words. Put that trip's photos in  basecamparchives/photos/<slug>/
  and list them under "photos".

  Fields
    slug     short name with no spaces; also the photo folder name
    number   "One", "Two", "Three"...  (shows as "Basecamp One")
    title    big name of the trip
    place    where it was
    when     any text, e.g. "July 12–14, 2026" or "Summer 2026"
    kind     "Camping", "Road trip", "City trip"...
    crew     who went: a list of names, e.g. ["Me", "Wilson", "Mom"]. Add, change or remove names anytime
    scene    drawing used until you add a cover photo: "lake", "city", or "peaks"
    cover    a photo file for the top of the page, e.g. "photos/calgary/cover.jpg" ("" = use the drawing)
    lat/lon  where to put the pin on the globe
    region   province or state, e.g. "Alberta" (used for the map filter)
    country  e.g. "Canada"
    summary  one or two lines for the card
    story    paragraphs — each "..." is one paragraph
    notes    short "field notes": favourite moments, food, funny quotes
    photos   { src: "photos/<slug>/file.jpg", caption: "..." }
*/
window.TRIPS = [
  {
    slug: "beauvais-lake",
    number: "One",
    title: "Beauvais Lake",
    place: "Beauvais Lake Provincial Park, Alberta",
    when: "Summer 2026",
    kind: "Camping",
    crew: ["Me", "Wilson"],
    scene: "lake",
    cover: "",
    lat: 49.41, lon: -114.10, region: "Alberta", country: "Canada",
    summary: "Our first camping trip together, just the two of us.",
    story: [],
    notes: [],
    photos: []
  },
  {
    slug: "calgary",
    number: "Two",
    title: "Calgary",
    place: "Calgary, Alberta",
    when: "Summer 2026",
    kind: "City trip",
    crew: ["Me", "Wilson"],
    scene: "city",
    cover: "",
    lat: 51.05, lon: -114.07, region: "Alberta", country: "Canada",
    summary: "The bigger trip, and we had lots of fun.",
    story: [],
    notes: [],
    photos: []
  }
];
