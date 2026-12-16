"""Build a self-contained module with the repository's existing artist renderer."""
from pathlib import Path
import re
ROOT=Path(__file__).resolve().parent
BASE=ROOT.parent/'maquillage-worker-test'
def bundle():
    eyewear=(BASE/'montures.mjs').read_text()
    effects=(BASE/'effets.mjs').read_text()
    effects=re.sub(r'^import .*?;\n','',effects,count=1,flags=re.M)
    def private(code):
        return re.sub(r'^export (?=(?:const|function|class) )','',code,flags=re.M)
    return ('const artRapide = (()=>{\n'+private(eyewear)+'\n'+private(effects)+
            '\nreturn {effects,effectSettings,paintMakeup};\n})();\n'+
            (ROOT/'presets.mjs').read_text())
if __name__=='__main__':
    print(bundle())
