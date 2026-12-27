import os, re, shutil
ARTICLES=['GB.html','dislipidemia.html','gdm-diabet.html','glp.html','imt.html','iron.html','macronutri.html','muscles.html','nutrition-diabetes.html','oteki.html','pitanie.html','psy.html','riski.html','vakcina.html','vitaminy.html']
for d in ['articles','data']: os.makedirs(d,exist_ok=True)
for f in ARTICLES: shutil.move(f,'articles/'+f)
for f in ['materials.json','search-keywords.json']: shutil.move(f,'data/'+f)
shutil.move('psy-data.js','js/psy-data.js')
for f in ['index.html','404.html']:
    t=open(f,encoding='utf-8').read()
    for a in ARTICLES: t=t.replace(a,'articles/'+a)
    open(f,'w',encoding='utf-8').write(t)
for f in ARTICLES:
    t=open('articles/'+f,encoding='utf-8').read()
    for pfx in ['css/','js/','images/','manifest.json','favicon.ico','apple-touch-icon.png','molecule.png','index.html','about.html','services.html','offer.pdf','perekus.pdf']:
        t=t.replace(pfx,'../'+pfx)
    t=t.replace('"psy-data.js"','"../js/psy-data.js"')
    open('articles/'+f,'w',encoding='utf-8').write(t)
for f in ['data/materials.json','data/search-keywords.json']:
    t=open(f,encoding='utf-8').read()
    for a in ARTICLES: t=re.sub(r'(?<![/\w])'+a,'articles/'+a,t)
    open(f,'w',encoding='utf-8').write(t)
t=open('js/materials.js',encoding='utf-8').read()
t=t.replace("'materials.json'","'data/materials.json'").replace("'search-keywords.json'","'data/search-keywords.json'")
open('js/materials.js','w',encoding='utf-8').write(t)
t=open('sitemap.xml',encoding='utf-8').read()
for a in ARTICLES: t=t.replace('https://pystogov-doc.ru/'+a+'</loc>','https://pystogov-doc.ru/articles/'+a+'</loc>')
open('sitemap.xml','w',encoding='utf-8').write(t)
t=open('.github/workflows/update-article-dates.yml',encoding='utf-8').read()
for a in ARTICLES: t=t.replace("'"+a+"'","'articles/"+a+"'").replace('"'+a+'"','"articles/'+a+'"')
t=t.replace("      - '*.html'", "      - '*.html'\n      - 'articles/*.html'")
open('.github/workflows/update-article-dates.yml','w',encoding='utf-8').write(t)
for f in ['scripts/update_article_dates.py']:
    t=open(f,encoding='utf-8').read()
    for a in ARTICLES: t=t.replace("'"+a+"'","'articles/"+a+"'").replace('"'+a+'"','"articles/'+a+'"')
    open(f,'w',encoding='utf-8').write(t)
TPL='<!DOCTYPE html>\n<html lang="ru">\n<head>\n<meta charset="UTF-8">\n<meta http-equiv="refresh" content="0; url=articles/{name}">\n<link rel="canonical" href="https://pystogov-doc.ru/articles/{name}">\n<title>{title}</title>\n</head>\n<body>\n<script>location.replace("articles/{name}")</script>\n<p>Страница переехала: <a href="articles/{name}">перейти</a></p>\n</body>\n</html>\n'
for a in ARTICLES:
    t=open('articles/'+a,encoding='utf-8').read()
    m=re.search(r'<title>(.*?)</title>',t,re.S)
    title=(m.group(1).strip() if m else a)
    open(a,'w',encoding='utf-8').write(TPL.replace('{name}',a).replace('{title}',title))
print('РЕСТРУКТУРИЗАЦИЯ ОРИГИНАЛА ЗАВЕРШЕНА')
