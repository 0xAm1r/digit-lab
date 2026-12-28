# Digit Lab

[Open the live playground](https://am1r.net/digit-lab/) · [Download the Python experiment](./experiment.zip)

Miles Cranmer created the [original NumPy classifier and its 57-character weight string](https://x.com/MilesCranmer/status/2137236204248764563). Digit Lab adds the interactive playground, training experiments, and the tuned string.

A browser playground for a 57-character handwritten digit classifier. Runs locally with no build step or external runtime dependencies. The interface includes drawing, exact per-key scoring on the 10,000-image MNIST test split, an error gallery, and recorded training runs. Browser edits are temporary. Copy the string before reloading if you want to keep it.

Open index.html in a modern browser or serve this folder with `python3 -m http.server 8757 --bind 127.0.0.1` and go to http://127.0.0.1:8757/. All asset links are relative. This directory is suitable as the root of a static GitHub Pages site.

## Experiment

The original 57-character string scored 9,511/10,000. Refining it by changing the space at one-based position 42 to @ scored 9,514/10,000. The public test set had been explored before this experiment. Three more correct predictions on that set are not evidence of a reliable improvement on unseen digits. The new independently trained model scored 9,116/10,000.

The Python code, exact keys, validation logs, instructions, and benchmark checks are in experiment.zip. The Training tab replays the recorded passes. Edits are rescored in the browser without fitting to the test set. Only freehand strokes are resized and centered. Test images retain their original pixels.

## Data

MNIST by Yann LeCun, Corinna Cortes, and Christopher J. C. Burges. [CVDF mirror](https://github.com/cvdfoundation/mnist). The mnist.js file contains the test images, labels, precomputed double-precision features, and four strings. The 57-byte figure refers to the model string only. The site stores benchmark data separately to keep the controls responsive.

- model.js computes weights using signed 64-bit wraparound and evaluates the real inverse Fourier transform at the 57 retained output positions.
- lab.js implements the interactive views and draws the training chart.
- runs.js contains the recorded checkpoints.
- style.css, index.html, and icon.svg form the static interface.
