# GFM readers

The table reader comes from `mdast-util-gfm-table@2.0.1`. The task reader
comes from `mdast-util-gfm-task-list-item@2.0.1`. The original packages
distribute the reader and writer in the same module, which loads the Markdown
printer on import. These extracts keep the reader handlers in TypeScript.
The task reader also records the source index of each task marker.

The upstream files and their hashes come from the pinned npm packages.
Both packages include the same MIT license. See [LICENSE](LICENSE) and
[provenance.json](provenance.json).
