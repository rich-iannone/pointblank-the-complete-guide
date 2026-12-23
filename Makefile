# Makefile for "Data Validation with Pointblank for Python" (a Quarto book).
#
# Rendering executes the Python chunks through the project's virtual
# environment. Quarto chooses its Jupyter kernel from an ACTIVATED venv (it
# keys off $VIRTUAL_ENV), so the render targets activate .venv first rather
# than relying on PATH or QUARTO_PYTHON, which Quarto ignores for kernel
# selection. Run `make` or `make help` to list targets.

SHELL := /bin/bash
VENV := .venv
ACTIVATE := source $(VENV)/bin/activate

# Pointblank is pinned to the release the book documents, so that outputs match
# what readers get from PyPI. Bump the pin when the book is updated for a new
# release. Override for a local editable checkout, for example:
#   make setup PB_SPEC="-e /path/to/pointblank"
PB_SPEC ?= "pointblank[geo]==1.5.0"

.DEFAULT_GOAL := help
.PHONY: help render preview chapter audit clean setup

help: ## List available targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
	  | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2}'

render: ## Render the whole book to docs/
	$(ACTIVATE) && quarto render

preview: ## Serve a live preview with auto-reload (Ctrl-C to stop)
	$(ACTIVATE) && quarto preview

chapter: ## Render one chapter, e.g. make chapter CH=05-analysis-loop.qmd
	@test -n "$(CH)" || { echo "Usage: make chapter CH=NN-name.qmd"; exit 1; }
	$(ACTIVATE) && quarto render $(CH) --to html

audit: ## Check prose style rules and callout fences across all chapters
	@$(VENV)/bin/python scripts/style_check.py

clean: ## Remove Quarto build artifacts (docs/, .quarto/, _freeze/)
	rm -rf docs .quarto _freeze

setup: ## Create .venv and install the dependencies needed to render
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
