# Runs mechcalc before every LaTeX run. It writes its files only when a value
# changed, so latexmk stops once everything has settled.
# On Windows, if "python" isn't found, write "py" instead.
$pdflatex = 'python -m mechcalc -q %S && pdflatex %O %S';
$lualatex = 'python -m mechcalc -q %S && lualatex %O %S';
$xelatex  = 'python -m mechcalc -q %S && xelatex %O %S';
