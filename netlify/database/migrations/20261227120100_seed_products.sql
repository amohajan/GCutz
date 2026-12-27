-- Sample catalogue. Names, prices and stock are made up; change them on the owner page
-- (stock and price) or with a new migration (everything else).
INSERT INTO products (id, name, description, category, size, price_cents, stock, sort) VALUES
  ('pomade',     'Strong hold pomade',   'Water based with a high shine. Washes out clean.',        'Hair',   '4 oz',    1800, 24, 1),
  ('clay',       'Matte clay',           'Firm hold with no shine, for short textured cuts.',       'Hair',   '3.5 oz',  2000, 18, 2),
  ('seasalt',    'Sea salt spray',       'Spray on damp hair for lift and texture.',                'Hair',   '8 fl oz', 1600, 15, 3),
  ('shampoo',    'Daily shampoo',        'Peppermint and tea tree. Gentle enough for every day.',   'Hair',   '12 fl oz',1700, 20, 4),
  ('beardoil',   'Beard oil',            'Cedar and orange. A few drops soften and tame.',          'Beard',  '1 fl oz', 2200, 16, 5),
  ('beardbalm',  'Beard balm',           'Beeswax and shea for light hold and flyaways.',           'Beard',  '2 oz',    1500, 18, 6),
  ('brush',      'Beard brush',          'Boar bristle set in a palm-size wooden handle.',          'Beard',  '',        1400, 12, 7),
  ('shave',      'Shave cream',          'Rich sandalwood lather. Brush in the photo not included.','Shave',  '5 oz',    1400, 14, 8),
  ('aftershave', 'Bay rum aftershave',   'Cools and tones after a close shave.',                    'Shave',  '6 fl oz', 1900, 12, 9),
  ('razor',      'Safety razor',         'Weighted steel handle. Comes with 10 blades.',            'Shave',  '',        3200,  8, 10),
  ('talc',       'Barber talc',          'Finishing powder for the neck after a cut.',              'Shave',  '9 oz',    1000, 20, 11),
  ('comb',       'Comb set',             'Two pocket combs, fine and wide teeth on each.',          'Tools',  'Set of 2', 900, 30, 12);
