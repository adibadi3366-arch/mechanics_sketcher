# The guide is built with XeLaTeX (for Inter). mechcalc runs first; the
# figures in figs/ are the example's at two values of b, so they are left as they are.
$pdf_mode = 5;
$xelatex = 'python -m mechcalc -q --no-figures %S && xelatex %O %S';
