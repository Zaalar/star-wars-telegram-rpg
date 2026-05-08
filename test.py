import codecs

with open('pazaak.md', 'rb') as f:
    raw1 = f.read()
with open('sabacc.md', 'rb') as f:
    raw2 = f.read()

try:
    text1 = raw1.decode('utf-8')
except:
    text1 = raw1.decode('windows-1251', errors='replace')

try:
    text2 = raw2.decode('utf-8')
except:
    text2 = raw2.decode('windows-1251', errors='replace')

with codecs.open('decoded.md', 'w', 'utf-8') as out:
    out.write("# Pazaak\n" + text1 + "\n# Sabacc\n" + text2)
