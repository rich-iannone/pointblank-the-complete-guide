# Makefile for "Pointblank: The Complete Guide to Data Validation in Python" (a Quarto book).
#
# Every chapter names the `pointblank-book` Jupyter kernel in its front matter, and `make setup`
# registers that kernel for the project's virtual environment, so the chapters run with the
# release of Pointblank that the book documents. The render targets also activate .venv, so that
# Quarto finds Jupyter there. Run `make` or `make help` to list targets.

SHELL := /bin/bash
VENV := .venv
ACTIVATE := source $(VENV)/bin/activate
KERNEL := pointblank-book

# Pointblank is pinned to the release the book documents, so that outputs match
# what readers get from PyPI. Bump the pin when the book is updated for a new
# release. Override for a local editable checkout, for example:
#   make setup PB_SPEC="-e /path/to/pointblank"
PB_SPEC ?= "pointblank[geo]==1.5.0"

# The book's extensions (in _extensions/) need Quarto 1.11.9 or later. The `quarto` on PATH is
# used when it's new enough, and otherwise the one that comes with Positron. To use another, set
# QUARTO, for example `make render QUARTO=/path/to/quarto`.
QUARTO_MIN := 1.11.9
QUARTO_CANDIDATES := quarto \
  /Applications/Positron.app/Contents/Resources/app/quarto/bin/quarto \
  /usr/lib/positron/resources/app/quarto/bin/quarto
ifndef QUARTO
QUARTO := $(shell for q in $(QUARTO_CANDIDATES); do \
  v=$$($$q --version 2>/dev/null) || continue; \
  if [ "$$(printf '%s\n' $(QUARTO_MIN) $$v | sort -V | head -n 1)" = $(QUARTO_MIN) ]; then \
    echo $$q; break; \
  fi; \
done)
endif

.DEFAULT_GOAL := help
.PHONY: help render preview chapter audit clean setup check-quarto

help: ## List available targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
	  | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

render: check-quarto ## Render the whole book to docs/
	$(ACTIVATE) && $(QUARTO) render

preview: check-quarto ## Serve a live preview with auto-reload (Ctrl-C to stop)
	$(ACTIVATE) && $(QUARTO) preview

chapter: check-quarto ## Render one chapter, e.g. make chapter CH=05-analysis-loop.qmd
	@test -n "$(CH)" || { echo "Usage: make chapter CH=NN-name.qmd"; exit 1; }
	$(ACTIVATE) && $(QUARTO) render $(CH) --to html

check-quarto: ## Show which Quarto the render targets use
	@test -n "$(QUARTO)" || { \
	  echo "The book needs Quarto $(QUARTO_MIN) or later, and none was found."; \
	  echo "Install it from https://quarto.org/docs/download/, or set QUARTO=/path/to/quarto."; \
	  exit 1; }
	@v=$$($(QUARTO) --version); \
	if [ "$$(printf '%s\n' $(QUARTO_MIN) $$v | sort -V | head -n 1)" != $(QUARTO_MIN) ]; then \
	  echo "$(QUARTO) is Quarto $$v, but the book needs $(QUARTO_MIN) or later."; exit 1; \
	fi; \
	echo "Using $(QUARTO) (Quarto $$v)"

audit: ## Check prose style rules and callout fences across all chapters
	@$(VENV)/bin/python scripts/style_check.py

clean: ## Remove Quarto build artifacts (docs/, .quarto/, _freeze/)
	rm -rf docs .quarto _freeze

setup: ## Create .venv, install the dependencies, and register the book's kernel
	python3 -m venv $(VENV)
	$(ACTIVATE) && python -m pip install --upgrade pip
	# ibis-framework 12.0.0 breaks with sqlglot 30.18+ and with duckdb 2.0, so both are
	# capped (as in the CI workflow) until Ibis releases a fix.
	$(ACTIVATE) && pip install jupyter $(PB_SPEC) polars pandas numpy "ibis-framework[duckdb]" \
	  "sqlglot<30.18" "duckdb<2"
	# The machine learning chapters train models with scikit-learn (the `ml` extra), the
	# YAML chapter composes configs with Hydra (the `hydra` extra), and the text chapter
	# identifies languages with langid. The geospatial chapter and the logistics playbook
	# build their layers with GeoPandas (shapely and pyproj come with the `geo` extra).
	$(ACTIVATE) && pip install "scikit-learn>=1.4.2" "hydra-core>=1.3" "lerna>=2.0.4" langid \
	  "geopandas>=1.0"
	# The chapters run in this kernel (the `jupyter:` key of each chapter's front matter)
	$(ACTIVATE) && python -m ipykernel install --user --name $(KERNEL) \
	  --display-name "Pointblank Book"
