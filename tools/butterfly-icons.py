"""Fetch the OpenMoji icons BUTTERFLY EFFECT uses into site/assets/butterfly/icons/<key>.svg.

OpenMoji (https://openmoji.org) by HfG Schwäbisch Gmünd, CC BY-SA 4.0. Credited on the game page and in
docs/butterfly/BUTTERFLY-PLAN.md. Re-run after adding a key:  python tools/butterfly-icons.py
Keys missing from OpenMoji (like the fire hydrant) are drawn by hand in site/assets/butterfly/icons/.
"""
import os, sys, urllib.request

ICONS = {
    'alien': '1F47D', 'balloon': '1F388', 'ballot': '1F5F3', 'banana': '1F34C', 'bandage': '1FA79',
    'barista': '1F469-200D-1F373', 'briefcase': '1F4BC', 'bucket': '1FAA3', 'bulb': '1F4A1', 'bus': '1F68C',
    'busstop': '1F68F', 'cake': '1F382', 'camera': '1F4F9', 'car': '1F697', 'cartwheel': '1F938',
    'cat': '1F408', 'climber': '1F9D7', 'coffee': '2615', 'collision': '1F4A5', 'couple': '1F491',
    'croissant': '1F950', 'crown': '1F451', 'dog': '1F415', 'droplet': '1F4A7', 'duck': '1F986',
    'firefighter': '1F9D1-200D-1F692', 'firetruck': '1F692', 'fireworks': '1F386', 'football': '1F3C8',
    'fountain': '26F2', 'globe': '1F30D', 'gus': '1F474', 'hearts': '1F495', 'hotdog': '1F32D',
    'ladder': '1FA9C', 'lena': '1F469-200D-1F4BC', 'loud': '1F4E2', 'loveletter': '1F48C', 'mail': '1F4EC',
    'mayor': '1F5E3', 'memo': '1F4DD', 'mic': '1F3A4', 'money': '1F4B8', 'newspaper': '1F4F0',
    'night': '1F303', 'paws': '1F43E', 'people': '1F465', 'phone': '260E', 'pigeon': '1F426',
    'placard': '1FAA7', 'plant': '1FAB4', 'plug': '1F50C', 'poo': '1F4A9', 'postbox': '1F4EE',
    'runner': '1F3C3', 'salt': '1F9C2', 'sandwich': '1F96A', 'satellite': '1F4E1',
    'scientist': '1F469-200D-1F52C', 'scissors': '2702', 'siren': '1F6A8', 'soap': '1F9FC',
    'splash': '1F4A6', 'sun': '2600', 'telescope': '1F52D', 'tow': '1F6FB', 'traffic': '1F6A6',
    'trophy': '1F3C6', 'tv': '1F4FA', 'wave': '1F30A', 'worker': '1F477', 'zap': '26A1',
    # Terminal B
    'board': '1F6EB', 'luggage': '1F9F3', 'beagle': '1F415-200D-1F9BA', 'walkway': '1F6B6', 'perfume': '1F9F4',
    'thermo': '1F321', 'agent': '1F468-200D-1F4BC', 'girl': '1F467', 'hoodie': '1F576', 'pilot': '1F469-200D-2708-FE0F',
    'plane': '2708', 'diplomat': '1F935-200D-2640-FE0F', 'diplomat2': '1F935-200D-2642-FE0F', 'astronaut': '1F469-200D-1F680',
    'sleep': '1F634', 'cheese': '1F9C0', 'rocket': '1F680', 'guitar': '1F3B8', 'storm': '26C8',
    'cards': '1F0CF', 'bunny': '1F430', 'closed': '1F6AB', 'napkin': '1F4DC', 'shirt': '1F33A', 'chair': '1FA91',
    'cart': '1F6D2', 'watch': '231A',
    # watch mode
    'truck': '1F69A', 'lorry': '1F69B', 'kid': '1F9D2', 'tree': '1F333',
    # UI
    'butterfly': '1F98B', 'clock': '1F570', 'map': '1F5FA', 'star': '2B50', 'sparkle': '1F31F', 'lock': '1F512',
    'bulbhint': '1F4A1', 'play': '25B6', 'question': '2753', 'you': '1F9D1',
}
URL = 'https://raw.githubusercontent.com/hfg-gmuend/openmoji/master/color/svg/{}.svg'

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'assets', 'butterfly', 'icons')
os.makedirs(out, exist_ok=True)
missing = []
for key, code in ICONS.items():
    path = os.path.join(out, key + '.svg')
    if os.path.exists(path) and '--force' not in sys.argv:
        continue
    try:
        with urllib.request.urlopen(URL.format(code), timeout=20) as r:
            svg = r.read().decode('utf-8')
    except Exception as e:  # noqa: BLE001
        missing.append(f'{key} ({code}): {e}')
        continue
    svg = svg.replace('id="emoji"', '')  # many icons per page: drop the duplicate id
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(svg)
print('missing:', missing or 'none')
