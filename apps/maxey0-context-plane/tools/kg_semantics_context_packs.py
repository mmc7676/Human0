"""Generate the Knowledge Graphs, Semantics and Context Engineering topic packs (Context Plane v1.6.0)
as SCW3/sources/packs/*.pack.json.

Why: Human0 asked (2026-12-22) for full topical and conceptual coverage of Teradata job 220772
(Principal Engineer, Semantic Platforms and Graph Intelligence) and of his own resume, under new
domains for knowledge graphs, semantics and context. The requirement-to-concept map is
docs/KG_SEMANTICS_CONTEXT_MAP.md.

Content is generated (Claude, 2026-12-22): concepts, skills and agents are hypotheses, not curated
knowledge. MCP rows are real: directory rows were found with SearchMcpRegistry on 2026-12-22; web
rows were checked with `git ls-remote` and by reading the project README on 2026-12-22, and tool
names are copied from those READMEs (left empty where the README names none). Context only: nothing
here executes or authorizes a query, write, deployment or purchase.
"""
import json, re, pathlib, sys

OUT = pathlib.Path(__file__).resolve().parent.parent / "SCW3" / "sources" / "packs"
slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
CHECKED = "2026-12-22"
PROC = {"builds", "plans", "computes", "drafts", "runs", "converts", "maps", "checks", "designs", "writes", "loads",
        "generates", "sets", "tunes", "measures", "profiles", "partitions", "migrates", "validates", "extracts", "links",
        "renders", "lays", "benchmarks", "indexes", "trains", "embeds", "scores", "traces", "versions", "audits", "assembles",
        "compiles", "detects", "runs", "translates", "serializes", "defines", "deploys", "monitors", "resolves", "merges",
        "clusters", "blocks", "aligns", "queries", "computes", "reviews", "tests", "records", "packs", "chunks", "evaluates"}

# --- MCP rows (real only) ----------------------------------------------------------------------
# registry rows: (uuid, desc, tools, source); web rows: (None, desc, tools, url, note)
REG = f"Anthropic connector directory (SearchMcpRegistry, {CHECKED})"
MCP = {
 # rows already in the graph are copied exactly (name, uuid, desc, tools, source): the first registration of a
 # server wins in build_scw3.py, so a changed copy would rewrite the existing row and move its links
 "Snowflake": ("ee49809c-50e1-4b24-bc17-17ce8887bfdf", "Retrieve both structured and unstructured data", ["Cortex Agents", "Cortex Search"], "Anthropic connector directory (SearchMcpRegistry, 2026-10-23)", ""),
 "Google Cloud BigQuery": ("7c316b77-98a0-4dbb-8b54-a96ae26a884f", "BigQuery: Advanced analytical insights for agents", ["list_dataset_ids", "get_dataset_info", "list_table_ids", "get_table_info", "execute_sql"], "Anthropic connector directory (SearchMcpRegistry, 2026-10-23)", ""),
 "JupiterOne": ("a12a9e90-4b84-4dcc-a2c3-146f91e46f25", "Ask questions about your JupiterOne agentic security and it asset graph and manage alerts, rules, and dashboards", ["execute-j1ql-query", "get-active-alerts", "create-dashboard", "evaluate-rule"], "Maxey0 base graph MCP table", ""),
 # directory rows new to the graph
 "dbt": ("16e6608d-6830-48b2-b6a2-519f323bf8e3", "dbt connector: explore, query and build dbt projects, including the dbt Semantic Layer metrics, dimensions and entities.", ["execute_sql", "text_to_sql", "get_dimension_values", "get_dimensions", "get_entities", "get_metrics_compiled_sql", "list_metrics", "list_saved_queries"], REG, ""),
 "Dremio Cloud": ("ed26cc20-7ac4-465b-8e99-1093d76a1730", "Dremio Cloud connector: lakehouse SQL, table schemas, table and view lineage and semantic search over the catalog.", ["GetFailedJobDetails", "BuildUsageReport", "GetRelevantMetrics", "RunSqlQuery", "GetSchemaOfTable", "GetTableOrViewLineage", "SemanticSearch"], REG, ""),
 "WisdomAI": ("e17dcc6c-22e7-4321-af6f-876135866c93", "WisdomAI connector: answers from governed enterprise data, with domain knowledge, metrics, relationships and synonym sets that define business meaning.", ["create_domain_draft", "delete_domain_knowledge", "delete_domain_metric", "delete_domain_relationship", "delete_domain_synonym_set", "delete_reviewed_query", "get_chat_result", "cancel_chat"], REG, ""),
 # web-listed rows; the first is already in the graph and copied exactly
 "Memory (reference server)": (None, "Reference MCP server: knowledge graph-based persistent memory system", [], "https://github.com/modelcontextprotocol/servers", "reference server; row copied from the existing graph (its src/memory/README.md lists create_entities, create_relations, add_observations, read_graph, search_nodes, open_nodes)"),
 "Neo4j Cypher MCP": (None, "Neo4j MCP server for Cypher: read the graph schema, run read Cypher queries and run write Cypher queries against a Neo4j database.", ["get_neo4j_schema", "read_neo4j_cypher", "write_neo4j_cypher"], "https://github.com/neo4j-contrib/mcp-neo4j/tree/main/servers/mcp-neo4j-cypher", "write tool mutates the database: context only here"),
 "Neo4j Data Modeling MCP": (None, "Neo4j MCP server for graph data modeling: validate nodes, relationships and whole models, export to OWL Turtle, Arrows JSON or Mermaid, and generate constraint and ingest Cypher.", ["validate_node", "validate_relationship", "validate_data_model", "export_to_owl_turtle", "load_from_owl_turtle", "export_to_arrows_json", "get_mermaid_config_str", "get_constraints_cypher_queries"], "https://github.com/neo4j-contrib/mcp-neo4j/tree/main/servers/mcp-neo4j-data-modeling", ""),
 "Neo4j Memory MCP": (None, "Neo4j MCP server that keeps knowledge graph memory of entities and relations in Neo4j.", [], "https://github.com/neo4j-contrib/mcp-neo4j/tree/main/servers/mcp-neo4j-memory", "named in the repository README; its own README not read"),
 "Teradata MCP Server": (None, "Teradata MCP server: connects AI agents to a Teradata database with enterprise security; tool groups for queries, administration, data quality, vector store and feature store, plus semantic layers defined in YAML.", [], "https://github.com/Teradata/teradata-mcp-server", "tool names live in its docs folder, not the README; not copied"),
 "Amazon Neptune MCP Server": (None, "AWS Labs Amazon Neptune MCP server: database status, graph schema, and openCypher and Gremlin queries for Neptune Database and Neptune Analytics.", [], "https://github.com/awslabs/mcp/tree/main/src/amazon-neptune-mcp-server", "runs any query sent, including mutations; tool names not listed in the README"),
 "Stardog Cloud MCP": (None, "Stardog Cloud MCP server: natural language questions over a Stardog knowledge graph through Voicebox, with generated SPARQL, reasoning chain and provenance.", ["voicebox_settings", "voicebox_ask", "voicebox_generate_query"], "https://github.com/stardog-union/stardog-cloud-mcp", ""),
 "FalkorDB MCP Server": (None, "FalkorDB MCP server: graph schema, node and relationship schemas, and Cypher queries (read only or read write) against FalkorDB graphs.", ["query_graph", "query_graph_readonly", "get_graph_schema", "get_node_schema", "get_relationship_schema"], "https://github.com/FalkorDB/FalkorDB-MCPServer", ""),
 "mcp-memgraph": (None, "Memgraph MCP server for database queries and schema tools, part of the Memgraph AI Toolkit with a context graph for agent memory.", [], "https://github.com/memgraph/ai-toolkit/tree/main/integrations/mcp-memgraph", "named in the toolkit README; tool names not listed there"),
 "Graphiti MCP Server": (None, "Graphiti MCP server: temporal knowledge graph memory for agents; add episodes, search entity nodes and facts with validity times, and manage the graph on Neo4j or FalkorDB.", ["add_memory", "search_nodes", "search_memory_facts", "get_episodes", "delete_entity_edge", "delete_episode", "clear_graph", "get_status"], "https://github.com/getzep/graphiti/tree/main/mcp_server", ""),
 "Qdrant MCP Server": (None, "Qdrant official MCP server: store text with metadata in a Qdrant collection and find it again by semantic vector search.", ["qdrant-store", "qdrant-find"], "https://github.com/qdrant/mcp-server-qdrant", ""),
 "Chroma MCP": (None, "Chroma MCP server: create and manage Chroma collections, add, update and delete documents, and query them by embedding similarity with metadata filters.", ["chroma_list_collections", "chroma_create_collection", "chroma_add_documents", "chroma_query_documents", "chroma_get_documents", "chroma_update_documents", "chroma_delete_documents"], "https://github.com/chroma-core/chroma-mcp", ""),
 "Pinecone MCP": (None, "Pinecone MCP server: search Pinecone documentation, create indexes with integrated embedding models, upsert and search records, cascading search and reranking.", ["search-docs", "list-indexes", "describe-index", "create-index-for-model", "upsert-records", "search-records", "cascading-search", "rerank-documents"], "https://github.com/pinecone-io/pinecone-mcp", ""),
 "Milvus MCP Server": (None, "Milvus MCP server: create and load collections, insert data, and run vector, full text, hybrid and filtered queries against Milvus.", ["milvus_list_collections", "milvus_create_collection", "milvus_insert_data", "milvus_vector_search", "milvus_text_search", "milvus_hybrid_search", "milvus_query"], "https://github.com/zilliztech/mcp-server-milvus", ""),
}

def mcp_rows(names):
    rows, notes = [], {}
    for n in names:
        u, d, tools, src, note = MCP[n]
        if u:
            rows.append([n, u, d, tools, "registry", src])
            notes[n] = f"directory hit, {src}"
        else:
            rows.append([n, None, d, tools, "web-listed", src])
            notes[n] = f"repository exists (git ls-remote {src.split('/tree/')[0]}, {CHECKED}); README read {CHECKED}" + (f"; {note}" if note else "")
    return rows, notes

def pack(tid, label, desc, prefix, domain, agents, checker, concepts, mcp=(), covers=()):
    """concepts: (cid, label, desc, keywords, primary agent, [(skill label, skill desc), ...])"""
    A = {f"{prefix}-{k}": v for k, v in agents.items()}
    ck = f"{prefix}-{checker}"
    cs, sk, lex = [], [], {}
    prim = [f"{prefix}-{c[4]}" for c in concepts]
    for i, (cid, cl, cd, kw, p, skills) in enumerate(concepts):
        cid = f"{prefix}-{cid}"
        cs.append([cid, cl, tid, cd, kw.split()])
        lex[cid.replace("-", "")] = kw
        sup = prim[(i + 1) % len(prim)]
        if sup == prim[i]:
            sup = next(x for x in A if x not in (prim[i], ck))
        for sl, sd in skills:
            kind = "procedural" if sd.split()[0].lower() in PROC else "semantic"
            sk.append([f"{prefix}-{slug(sl)}", cid, sl, sd, kind, [[prim[i], "primary"], [ck, "checker"], [sup, "support"]]])
    for a in A:
        if not any(a == r[0] for s in sk for r in s[5]):
            sys.exit(f"unused agent {a}")
    rows, notes = mcp_rows(mcp)
    return {"schema": "human0.topic-pack/1", "id": tid, "topic": {"id": tid, "label": label, "desc": desc},
            "concepts": cs, "skills": sk, "agents": A, "mcp": rows, "lexicon": lex,
            "provenance": {"generated_by": f"Claude (claude-opus-5-5), teradata-interview channel thread, {CHECKED}; Human0 asked for coverage of Teradata job 220772 and his resume",
                           "levels": {"topic": "user", "concepts": "generated", "skills": "generated", "agents": "generated", "mcp": "real" if rows else "none"},
                           "proposed_domain": domain,
                           "covers": list(covers),
                           "mcp_checked_at": CHECKED,
                           "mcp_notes": notes,
                           "limitations": "Concepts, skills and agents are generated hypotheses, not curated knowledge. Context only: nothing here executes or authorizes a query, write or deployment."}}

P = []
KG, SEM, CTX = "knowledge-graphs", "semantics-and-ontology", "context-engineering"

# ======================================== KNOWLEDGE GRAPHS ========================================
P.append(pack("rdf-and-linked-data", "RDF and Linked Data", "The RDF data model and linked data: triples of subject, predicate and object, IRIs and namespace prefixes, literals and datatypes, blank nodes, named graphs and quads, RDF-star statements about statements, and the serializations Turtle, N-Triples, JSON-LD and RDF/XML.", "kgrdf", KG,
 {"modeler": "RDF Modeler Agent", "serializer": "RDF Serialization Agent", "publisher": "Linked Data Publisher Agent", "checker": "RDF Checker Agent"}, "checker", [
 ("triples", "Triples, IRIs and Namespaces", "Every fact as a subject, predicate and object; resources named by IRIs, shortened by namespace prefixes such as mx: or rdfs:, with literals, datatypes and language tags.", "rdf triple subject predicate object iri namespace prefix literal datatype", "modeler",
  [("Triple Modeler", "Turns a set of facts or a table row into RDF triples with IRIs, a namespace prefix plan and typed literals."),
   ("Namespace Plan Writer", "Designs the base IRI, namespace prefixes and IRI minting rules for a new vocabulary so identifiers stay stable across builds."),
   ("Blank Node Reviewer", "Reviews where blank nodes are used and recommends minted IRIs where a node must be referenced, merged or linked later.")]),
 ("serialization", "RDF Serializations", "The same graph written as Turtle, N-Triples, N-Quads, TriG, JSON-LD or RDF/XML, and converting between them without losing triples.", "turtle ntriples nquads trig jsonld rdfxml serialization format parse", "serializer",
  [("RDF Format Converter", "Converts a graph between Turtle, JSON-LD, N-Triples and RDF/XML and checks that the triple count is unchanged after the round trip."),
   ("JSON-LD Context Writer", "Writes a JSON-LD context that maps plain JSON keys to vocabulary IRIs so existing JSON becomes linked data."),
   ("Turtle Syntax Debugger", "Finds the line and cause of a Turtle parse error, such as a missing prefix, an unescaped literal or a stray period.")]),
 ("named-graphs", "Named Graphs, Quads and Datasets", "Grouping triples into named graphs inside a dataset so each graph can carry its source, version or access rule.", "named graph quad dataset context source version partition", "modeler",
  [("Named Graph Planner", "Plans which triples go into which named graph, by source, version or tenant, and how queries select them."),
   ("Dataset Provenance Tagger", "Records the source, load time and version of each named graph so a fact can be traced to where it came from.")]),
 ("rdf-star", "RDF-star and Statement Qualifiers", "Saying something about a triple (who asserted it, when, with what confidence) with RDF-star, RDF 1.2 triple terms or classic reification, and how this compares with edge properties in a property graph.", "rdfstar reification qualifier statement annotation confidence edge property", "modeler",
  [("Statement Qualifier Modeler", "Models confidence, source or time on individual facts with RDF-star or reification and shows the equivalent property graph edge properties."),
   ("Reification Pattern Chooser", "Compares RDF-star, singleton properties, n-ary relations and named graphs for qualifying statements and recommends one with its query cost.")]),
 ("linked-data", "Linked Data Publishing", "Publishing resources on the web so their IRIs dereference to descriptions, linking to outside datasets such as Wikidata or DBpedia with owl:sameAs or skos:exactMatch.", "linked dereference publish sameas wikidata dbpedia link http", "publisher",
  [("Linked Data Publisher", "Plans how vocabulary and instance IRIs resolve over HTTP, with content negotiation between HTML, Turtle and JSON-LD."),
   ("External Link Mapper", "Links local entities to Wikidata or DBpedia identifiers with sameAs or exactMatch and records how each link was decided.")]),
 ], ("Stardog Cloud MCP", "Memory (reference server)"), covers=("RDF (posting)", "RDF, Turtle, RDF/XML (resume)", "mx: Turtle ontology (build_owl.py)")))

P.append(pack("sparql-cypher-gremlin-and-graph-query-languages", "SPARQL, Cypher, Gremlin and Graph Query Languages", "Querying graphs: SPARQL over RDF, Cypher and openCypher over property graphs, Gremlin traversals, the ISO GQL standard, GraphQL APIs over graph data, and making graph queries fast.", "kgqry", KG,
 {"sparql": "SPARQL Agent", "cypher": "Cypher Agent", "gremlin": "Gremlin Agent", "api": "Graph API Agent", "tuner": "Graph Query Tuner Agent", "checker": "Graph Query Checker Agent"}, "checker", [
 ("sparql", "SPARQL Querying", "SPARQL SELECT, CONSTRUCT, ASK and DESCRIBE over RDF: basic graph patterns, OPTIONAL, FILTER, property paths, aggregates and federated SERVICE calls.", "sparql select construct ask optional filter property path service federated", "sparql",
  [("SPARQL Query Writer", "Writes a SPARQL query for a question, with prefixes, graph patterns, OPTIONAL and FILTER, and explains each pattern."),
   ("SPARQL Property Path Builder", "Writes SPARQL property paths such as rdfs:subClassOf* to walk class or part-of hierarchies of any depth."),
   ("Federated SPARQL Planner", "Plans SERVICE calls that join a local graph with a remote endpoint such as Wikidata and limits what each endpoint returns.")]),
 ("sparql-update", "SPARQL Update and Graph Store Protocol", "Changing RDF data with INSERT DATA, DELETE WHERE and graph management operations, and loading data through the graph store protocol.", "insert delete update load graph store protocol mutation", "sparql",
  [("SPARQL Update Writer", "Writes SPARQL INSERT and DELETE operations for a change and a dry-run SELECT that shows which triples it would touch."),
   ("Bulk Load Planner", "Plans a bulk RDF load into a triplestore by named graph, batch size and rollback point.")]),
 ("cypher", "Cypher and openCypher", "Cypher pattern matching over labeled property graphs: MATCH, OPTIONAL MATCH, WHERE, MERGE, path patterns, aggregation and APOC procedures in Neo4j.", "cypher opencypher match merge where path apoc neo4j pattern", "cypher",
  [("Cypher Query Writer", "Writes a Cypher query for a question from the graph schema, with MATCH patterns, WHERE filters and RETURN shape."),
   ("Cypher to SPARQL Translator", "Translates a Cypher pattern into the equivalent SPARQL query over an RDF version of the same data and notes what changes."),
   ("APOC Procedure Chooser", "Picks the APOC procedure for a job such as path expansion, batching or import, and shows the call.")]),
 ("gremlin", "Gremlin Traversals", "Imperative graph traversals in Apache TinkerPop Gremlin, used by JanusGraph, Amazon Neptune and others.", "gremlin tinkerpop traversal janusgraph neptune step vertex", "gremlin",
  [("Gremlin Traversal Writer", "Writes a Gremlin traversal for a question and shows the equivalent Cypher pattern."),
   ("Traversal Explainer", "Explains a Gremlin traversal step by step and where it fans out across many vertices.")]),
 ("gql-graphql", "GQL and GraphQL over Graphs", "The ISO GQL graph query standard and GraphQL APIs that expose graph data to applications with typed schemas and resolvers.", "gql graphql schema resolver api standard iso typed", "api",
  [("GraphQL Schema Designer", "Designs a GraphQL schema over a knowledge graph with types, relations and pagination, and maps each field to a graph query."),
   ("GQL Standard Explainer", "Explains how ISO GQL relates to Cypher and SQL property graph queries and what it means for portability.")]),
 ("optimization", "Graph Query Performance", "Making graph queries fast: indexes and constraints, query plans, cardinality, avoiding Cartesian products and unbounded paths, and caching.", "index constraint plan profile explain cardinality cartesian performance cache", "tuner",
  [("Graph Query Profiler", "Profiles a slow Cypher or SPARQL query, reads the plan and names the step that explodes in rows."),
   ("Graph Index Planner", "Plans indexes and uniqueness constraints for the lookups a workload uses and checks they are used by the plan.")]),
 ], ("Neo4j Cypher MCP", "Stardog Cloud MCP", "Amazon Neptune MCP Server", "FalkorDB MCP Server"), covers=("Cypher, SPARQL, Gremlin, GraphQL (posting)", "Cypher, APOC (resume)", "SPARQL rule inside the SHACL file")))

P.append(pack("graph-databases-and-database-types", "Graph Databases and Database Types", "Choosing and running a data store: labeled property graph databases (Neo4j, Memgraph, FalkorDB, TigerGraph), RDF triplestores (Stardog, GraphDB, Virtuoso, Neptune), multi-model and distributed graph stores (JanusGraph), and how graphs compare with relational, document, key value, columnar MPP and vector databases.", "kgdb", KG,
 {"architect": "Data Store Architect Agent", "lpg": "Property Graph Agent", "triplestore": "Triplestore Agent", "migrator": "Graph Migration Agent", "checker": "Data Store Checker Agent"}, "checker", [
 ("lpg", "Labeled Property Graphs", "Nodes with labels, relationships with types, and key value properties on both; how Neo4j, Memgraph and FalkorDB store and index them.", "property graph label relationship node neo4j memgraph falkordb lpg", "lpg",
  [("Property Graph Modeler", "Models a domain as nodes, labels, relationship types and properties, and lists the questions each relationship answers."),
   ("Neo4j Schema Reviewer", "Reviews a Neo4j model for supernodes, missing constraints, overloaded labels and properties that should be nodes.")]),
 ("triplestores", "RDF Triplestores", "Databases built for RDF and SPARQL, with reasoning support: Stardog, Ontotext GraphDB, Virtuoso, Apache Jena Fuseki and Amazon Neptune.", "triplestore stardog graphdb virtuoso jena fuseki neptune reasoning", "triplestore",
  [("Triplestore Selector", "Compares triplestores on SPARQL support, reasoning profile, scale, licensing and hosting for a workload."),
   ("Reasoning Mode Planner", "Decides whether inference runs at load time or query time in a triplestore and what that costs in storage and latency.")]),
 ("lpg-vs-rdf", "Property Graph versus RDF", "When to use a labeled property graph and when to use RDF: edge properties versus RDF-star, schema-optional versus ontology-first, Cypher versus SPARQL, and bridges such as neosemantics (n10s) between them.", "rdf property graph neosemantics n10s bridge mapping tradeoff ontology", "architect",
  [("Graph Model Tradeoff Analyst", "Compares a property graph database and an RDF triplestore for one use case on modeling, querying, reasoning and tooling, and recommends which to choose."),
   ("RDF to Property Graph Mapper", "Maps RDF classes and properties to node labels, relationship types and properties, and back, and lists what does not survive the trip.")]),
 ("db-types", "Database Types", "Relational, document, key value, wide column, columnar MPP warehouse, time series, search, vector and graph databases, and which questions each answers well.", "relational document keyvalue columnar mpp warehouse timeseries vector database type", "architect",
  [("Database Type Chooser", "Chooses a database type for a workload from its access patterns, consistency needs, scale and query shape, and names a second choice."),
   ("Polyglot Persistence Planner", "Plans which data lives in a warehouse, a graph store and a vector index, and how identifiers keep them joined.")]),
 ("distributed-graph-stores", "Distributed and Multi-model Graph Stores", "Graph stores that scale out across machines (JanusGraph, TigerGraph, Neptune) and multi-model stores that keep graph, document and vector data together.", "janusgraph tigergraph distributed multimodel scale shard cluster backend", "architect",
  [("Distributed Graph Store Evaluator", "Evaluates distributed graph stores for a target of hundreds of millions to billions of edges on partitioning, query language and operations."),
   ("Graph Benchmark Planner", "Plans a benchmark of candidate graph stores with the real queries, data size and concurrency the workload needs.")]),
 ("migration", "Graph Migration and Interoperability", "Moving a graph between stores or models: export formats, CSV and Parquet bulk import, neosemantics, and keeping identifiers stable.", "migration export import csv parquet bulk identifier interoperability", "migrator",
  [("Graph Migration Planner", "Plans a move from one graph store to another with export format, identifier mapping, validation counts and a rollback point."),
   ("Graph Round Trip Checker", "Checks that a graph exported and reimported keeps every node, relationship and property, by count and by sample.")]),
 ], ("Neo4j Cypher MCP", "Neo4j Data Modeling MCP", "FalkorDB MCP Server", "mcp-memgraph", "Amazon Neptune MCP Server", "Teradata MCP Server", "Google Cloud BigQuery", "Snowflake"), covers=("Neo4j, Neptune, TigerGraph, JanusGraph, Stardog (posting)", "property graphs (posting)", "Neo4j Certified Developer (resume)", "database types (Human0's ask)")))

P.append(pack("graph-types-and-graph-theory", "Graph Types and Graph Theory", "The kinds of graphs and their mathematics: directed and undirected, weighted, multigraphs, trees and DAGs, bipartite and heterogeneous graphs, hypergraphs, temporal graphs, knowledge graphs versus property graphs, and how graphs are stored as adjacency lists or matrices.", "kgtyp", KG,
 {"theorist": "Graph Theory Agent", "modeler": "Graph Structure Agent", "checker": "Graph Theory Checker Agent"}, "checker", [
 ("basic-types", "Directed, Weighted and Multigraphs", "Directed versus undirected edges, weighted edges, self loops and multiple edges between the same pair of nodes.", "directed undirected weighted multigraph loop edge vertex degree", "theorist",
  [("Graph Type Classifier", "Classifies a dataset's graph as directed or undirected, weighted or not, simple or multigraph, and says what algorithms that allows."),
   ("Degree Distribution Profiler", "Computes in-degree and out-degree distributions and flags hubs and isolated nodes.")]),
 ("trees-dags", "Trees, DAGs and Hierarchies", "Trees with one parent per node, directed acyclic graphs that allow several parents, and cycles; why a strict tree makes inheritance and routing simple.", "tree dag acyclic hierarchy parent cycle topological inheritance", "theorist",
  [("Hierarchy Shape Checker", "Checks whether a hierarchy is a tree, a DAG or has cycles, and lists every node with more than one parent."),
   ("Tree versus DAG Analyst", "Explains what a one-parent tree gains and loses against a DAG for a taxonomy or routing hierarchy.")]),
 ("heterogeneous", "Bipartite and Heterogeneous Graphs", "Bipartite graphs of two node kinds, heterogeneous graphs with many node and edge types, and knowledge graphs as typed multi-relational graphs.", "bipartite heterogeneous typed multirelational knowledge schema projection", "modeler",
  [("Bipartite Projection Builder", "Projects a bipartite graph, such as people and projects, onto one node kind and weights the new edges by shared neighbors."),
   ("Heterogeneous Schema Mapper", "Maps a heterogeneous graph's node and edge types into a metagraph that shows which types connect.")]),
 ("hypergraphs", "Hypergraphs and N-ary Relations", "Edges that join more than two nodes, and how hypergraphs are modeled with event nodes or reification in property graphs and RDF.", "hypergraph hyperedge nary relation event node reification", "modeler",
  [("N-ary Relation Modeler", "Models a relation among three or more things as an event node with role edges and shows the hypergraph it stands for.")]),
 ("temporal", "Temporal and Dynamic Graphs", "Graphs that change over time: snapshots, edge validity intervals, streaming edges and time-aware queries.", "temporal dynamic snapshot validity interval time streaming change", "modeler",
  [("Temporal Graph Modeler", "Models when edges are valid with start and end times or snapshots and writes the query for the graph as of a date."),
   ("Graph Change Detector", "Compares two graph snapshots and lists added, removed and changed nodes and edges.")]),
 ("representation", "Graph Representations", "Adjacency lists, adjacency and incidence matrices, edge lists and compressed sparse row formats, and their memory and speed trade-offs.", "adjacency matrix list incidence csr sparse memory representation", "theorist",
  [("Graph Representation Chooser", "Chooses an adjacency list, matrix or compressed sparse row format for a graph's size, density and access pattern.")]),
 ], (), covers=("graph types (Human0's ask)", "one parent per node tree (resume SHACL rule)")))

P.append(pack("graph-algorithms-and-network-analytics", "Graph Algorithms and Network Analytics", "Algorithms that read a graph's structure: traversals and shortest paths, centrality such as PageRank and betweenness, community detection such as Louvain and label propagation, similarity and link analysis, and running them in graph data science libraries.", "kgalg", KG,
 {"pathfinder": "Pathfinding Agent", "centrality": "Centrality Agent", "community": "Community Detection Agent", "similarity": "Graph Similarity Agent", "checker": "Graph Analytics Checker Agent"}, "checker", [
 ("traversal", "Traversal and Shortest Paths", "Breadth first and depth first search, Dijkstra, A star and all-pairs shortest paths, and k-hop neighborhoods.", "traversal bfs dfs shortest path dijkstra astar hop neighborhood", "pathfinder",
  [("Shortest Path Finder", "Finds the shortest or cheapest path between two nodes with Dijkstra or A star and explains each hop."),
   ("K-hop Neighborhood Extractor", "Extracts the k-hop neighborhood around a node with a cap on fan-out so a query stays bounded.")]),
 ("centrality", "Centrality and Importance", "Degree, betweenness, closeness, eigenvector and PageRank centrality, and what each says about a node's importance.", "centrality pagerank betweenness closeness eigenvector degree importance influence", "centrality",
  [("PageRank Runner", "Runs PageRank on a graph, reports the top nodes and checks the result against degree to explain surprises."),
   ("Bridge Node Finder", "Finds nodes with high betweenness that connect otherwise separate parts of the graph.")]),
 ("community", "Community Detection", "Louvain, Leiden, label propagation (LPA), connected components and modularity for finding clusters of densely linked nodes.", "community louvain leiden label propagation lpa modularity cluster components", "community",
  [("Community Detector", "Runs Louvain or label propagation, reports communities with their sizes and modularity, and names each by its most central members."),
   ("Connected Components Checker", "Finds weakly and strongly connected components and lists isolated islands that should be linked or removed.")]),
 ("similarity", "Node Similarity and Link Analysis", "Jaccard and overlap similarity, common neighbors, Adamic-Adar and other link prediction scores computed from structure alone.", "similarity jaccard overlap common neighbors adamic link prediction score", "similarity",
  [("Node Similarity Scorer", "Scores node pairs by Jaccard or common neighbors and lists the most similar pairs with their shared neighbors."),
   ("Structural Link Predictor", "Predicts likely missing links from Adamic-Adar or preferential attachment and holds back low-confidence ones for review.")]),
 ("gds", "Graph Data Science Libraries", "Running algorithms in Neo4j Graph Data Science, NetworkX, igraph and Spark GraphFrames: projections, memory estimates and writing results back.", "gds networkx igraph graphframes projection estimate library algorithm", "community",
  [("Graph Projection Planner", "Plans an in-memory graph projection of the labels and relationships an algorithm needs and estimates its memory."),
   ("Algorithm Library Chooser", "Chooses between Neo4j GDS, NetworkX, igraph and Spark GraphFrames for an algorithm and a graph size.")]),
 ], ("Neo4j Cypher MCP", "FalkorDB MCP Server"), covers=("graph algorithms (posting)", "community detection, LPA, shortest paths (resume, Neo4jNLP)")))

P.append(pack("graph-machine-learning-and-embeddings", "Graph Machine Learning and Embeddings", "Learning from graph structure: node embeddings such as node2vec, graph neural networks (GCN, GraphSAGE, GAT), knowledge graph embeddings (TransE, RotatE), link prediction and node classification tasks, and evaluating them without leakage.", "kgml", KG,
 {"embedder": "Graph Embedding Agent", "gnn": "Graph Neural Network Agent", "kge": "Knowledge Graph Embedding Agent", "evaluator": "Graph ML Evaluator Agent", "checker": "Graph ML Checker Agent"}, "checker", [
 ("node-embeddings", "Node Embeddings", "Random walk embeddings such as DeepWalk and node2vec, and fast random projection embeddings, that turn each node into a vector.", "node embedding node2vec deepwalk random walk projection vector", "embedder",
  [("Node Embedding Builder", "Builds node2vec or random projection embeddings for a graph and checks that nearby vectors are structurally similar nodes."),
   ("Embedding Dimension Tuner", "Tunes embedding dimension, walk length and window on a held-out link prediction task.")]),
 ("gnn", "Graph Neural Networks", "GCN, GraphSAGE and GAT models that learn a node's representation from its neighbors, and message passing in general.", "gnn gcn graphsage gat message passing neighbor aggregation", "gnn",
  [("GNN Model Planner", "Plans a graph neural network for a task: architecture, features, neighbor sampling and training split."),
   ("Message Passing Explainer", "Explains message passing in a GNN layer and why depth causes over-smoothing.")]),
 ("kge", "Knowledge Graph Embeddings", "TransE, DistMult, ComplEx and RotatE models that embed entities and relation types to score missing triples.", "transe distmult complex rotate entity relation triple completion", "kge",
  [("KG Embedding Trainer", "Trains a knowledge graph embedding model on triples and scores candidate missing facts by rank."),
   ("KG Completion Reviewer", "Reviews predicted missing triples and sends high-scoring but unsupported ones to a human for review.")]),
 ("tasks", "Link Prediction and Node Classification", "Predicting missing edges, classifying nodes and predicting graph-level labels, with features from structure and attributes.", "link prediction node classification label feature mapping column", "gnn",
  [("Mapping Link Predictor", "Predicts missing column-to-term or entity-to-class mappings from a node's neighbors and lineage and ranks them for a steward."),
   ("Node Classifier Builder", "Builds a node classifier, such as flagging columns that hold personal data, from structure and attributes.")]),
 ("evaluation", "Graph ML Evaluation", "Evaluating graph models with edge splits, negative sampling, Hits at k, MRR and AUC, and avoiding leakage between training and test edges.", "evaluation split negative sampling hits mrr auc leakage", "evaluator",
  [("Link Prediction Evaluator", "Splits edges without leakage, samples negatives and reports Hits at 10, MRR and AUC for a link prediction model."),
   ("Leakage Auditor", "Checks a graph ML pipeline for leakage, such as test edges present in features or embeddings trained on the full graph.")]),
 ], (), covers=("graph ML, GNNs, graph embeddings (posting)", "gap: GNN in production (claims-and-gaps)")))

P.append(pack("graph-visualization-and-exploration", "Graph Visualization and Exploration", "Seeing a graph: force-directed, hierarchical and radial layouts, 2D and 3D rendering with WebGL and Three.js, rendering very large graphs, interactive exploration with filtering and focus, and tools such as Cytoscape, Gephi, Neo4j Bloom and Arrows.", "kgviz", KG,
 {"designer": "Graph Visualization Designer Agent", "renderer": "Graph Rendering Agent", "explorer": "Graph Exploration Agent", "checker": "Graph Visualization Checker Agent"}, "checker", [
 ("layouts", "Graph Layouts", "Force-directed, hierarchical (layered), radial, circular and tree layouts, and which shape a reader needs for a question.", "layout force directed hierarchical layered radial circular tree", "designer",
  [("Layout Chooser", "Chooses a force-directed, hierarchical or radial layout for a graph and a question, with node and edge encodings."),
   ("Hierarchy Layout Builder", "Lays out a domain, topic, concept and skill hierarchy as a layered or radial tree with labels that do not overlap.")]),
 ("3d", "3D and WebGL Graph Rendering", "Rendering graphs in 3D with WebGL, Three.js and 3d-force-graph: camera, level of detail, labels and performance.", "threejs webgl 3d render camera level detail force graph", "renderer",
  [("3D Graph Scene Builder", "Builds a Three.js or 3d-force-graph scene for a graph with color by type, size by importance and camera focus on selection."),
   ("Render Performance Tuner", "Measures frame rate on a large graph and tunes level of detail, instancing and label culling until it stays smooth.")]),
 ("large-graphs", "Visualizing Large Graphs", "Showing graphs too big to draw whole: sampling, aggregation into super nodes, edge bundling, and progressive loading.", "large sampling aggregation bundling progressive cluster supernode", "renderer",
  [("Large Graph Summarizer", "Aggregates a large graph into community super nodes and lets the reader expand one at a time."),
   ("Edge Bundling Planner", "Plans edge bundling or filtering so a dense graph shows its structure instead of a hairball.")]),
 ("exploration", "Interactive Graph Exploration", "Search, filter, expand neighbors, path highlighting, and linked views between a graph and a table or detail panel.", "interactive explore filter expand highlight panel search", "explorer",
  [("Graph Explorer Designer", "Designs the search, filter, expand and detail panel interactions for exploring a knowledge graph in a browser."),
   ("Path Highlighter", "Highlights the path between two selected nodes and shows each hop's relationship and source.")]),
 ("tools", "Graph Visualization Tools", "Cytoscape and Cytoscape.js, Gephi, Neo4j Bloom, Arrows, Graphviz and Mermaid, and when each fits.", "cytoscape gephi bloom arrows graphviz mermaid tool diagram", "designer",
  [("Graph Viz Tool Chooser", "Chooses a graph visualization tool for an audience and data size, and exports the graph in the format it reads."),
   ("Data Model Diagrammer", "Draws a graph data model as an Arrows or Mermaid diagram from its node labels and relationship types.")]),
 ], ("Neo4j Data Modeling MCP",), covers=("graph and graph viz (Human0's ask)", "inline 3D graph app (resume)")))

P.append(pack("graph-platforms-at-scale", "Graph Platforms at Scale", "Building graph platforms for hundreds of millions to billions of nodes and edges: partitioning and sharding, distributed graph processing (Pregel, Spark GraphX and GraphFrames), streaming and batch ingestion from Kafka and Spark, incremental updates, graph service APIs on Kubernetes, and observability.", "kgscl", KG,
 {"architect": "Graph Platform Architect Agent", "ingest": "Graph Ingestion Agent", "processing": "Distributed Graph Processing Agent", "ops": "Graph Platform Operations Agent", "checker": "Graph Platform Checker Agent"}, "checker", [
 ("partitioning", "Partitioning and Sharding Graphs", "Splitting a large graph across machines by tenant, source or community, edge-cut versus vertex-cut, and keeping most queries inside one partition.", "partition shard edgecut vertexcut tenant locality billions scale", "architect",
  [("Graph Partition Planner", "Plans how to partition a billion-edge graph by tenant, source or community and estimates how many queries cross partitions."),
   ("Supernode Mitigation Planner", "Finds supernodes with millions of edges and plans how to split or index them so traversals stay fast.")]),
 ("ingestion", "Graph Ingestion Pipelines", "Loading structured, semi-structured and unstructured data, event streams, APIs and LLM outputs into a graph with batch and streaming pipelines.", "ingestion pipeline batch streaming kafka spark load upsert idempotent", "ingest",
  [("Streaming Graph Ingest Designer", "Designs a Kafka-fed pipeline that turns change events into idempotent graph upserts with ordering and retries."),
   ("Batch Graph Load Planner", "Plans a Spark batch job that builds nodes and edges from tables and files and bulk loads them with validation counts."),
   ("LLM Output Ingest Gate", "Plans how LLM-extracted entities and relations enter the graph only after confidence thresholds and review.")]),
 ("incremental", "Incremental Updates and Freshness", "Keeping a large graph current without rebuilds: change data capture, versioned snapshots, digests and freshness metrics.", "incremental cdc change capture snapshot digest freshness version", "ingest",
  [("Graph Freshness Monitor", "Measures how far each source in the graph lags its system of record and alerts when a threshold is passed."),
   ("Snapshot Version Planner", "Plans versioned graph snapshots with a digest per build so any answer can name the graph version it used.")]),
 ("processing", "Distributed Graph Processing", "Bulk synchronous parallel processing in the Pregel model, Spark GraphX and GraphFrames, and running algorithms over graphs that do not fit on one machine.", "pregel graphx graphframes spark distributed bsp superstep", "processing",
  [("Pregel Job Designer", "Designs a Pregel-style job for an algorithm such as PageRank or connected components on a distributed graph."),
   ("GraphFrames Job Builder", "Builds a Spark GraphFrames job from vertex and edge tables and runs motif finding or label propagation.")]),
 ("serving", "Graph Service APIs and Deployment", "Serving graph queries behind an API: query timeouts, pagination, caching, containers, Kubernetes, CI/CD and multi-tenant isolation.", "api service kubernetes container cicd timeout cache tenant", "ops",
  [("Graph API Designer", "Designs a graph query API with timeouts, pagination, caching and per-tenant limits."),
   ("Graph Service Deployment Planner", "Plans container images, Kubernetes resources, health checks and a CI/CD pipeline for a graph service.")]),
 ("observability", "Graph Platform Observability", "Latency, throughput, memory and query error metrics for a graph platform, slow query logs and capacity planning.", "observability latency throughput memory metrics slow query capacity", "ops",
  [("Graph SLO Writer", "Writes latency and availability targets for graph queries and the dashboards and alerts that track them."),
   ("Capacity Planner", "Projects graph growth in nodes and edges and plans memory, storage and machine count ahead of it.")]),
 ], ("Amazon Neptune MCP Server", "Neo4j Cypher MCP", "Teradata MCP Server", "Snowflake"), covers=("billions of nodes and edges (posting)", "Kafka, Spark, Kubernetes, CI/CD (posting)", "gap: scale (cover letter)")))

P.append(pack("entity-resolution-and-identity-graphs", "Entity Resolution and Identity Graphs", "Deciding when records refer to the same real-world thing and linking them: normalization, blocking, pairwise matching (rules, probabilistic Fellegi-Sunter, learned), clustering into entities, golden records, identity graphs and human review.", "kger", KG,
 {"normalizer": "Record Normalization Agent", "matcher": "Record Matching Agent", "clusterer": "Entity Clustering Agent", "steward": "Identity Steward Agent", "checker": "Entity Resolution Checker Agent"}, "checker", [
 ("normalization", "Normalization and Standardization", "Cleaning names, addresses, dates and identifiers into comparable forms before matching.", "normalize standardize clean name address identifier format", "normalizer",
  [("Record Normalizer", "Normalizes names, addresses, phone numbers and identifiers into standard forms and records every change made."),
   ("Column Name Normalizer", "Normalizes column and table names, such as Cust_ID and customer_number, into tokens that can be matched across systems.")]),
 ("blocking", "Blocking and Candidate Generation", "Cutting the number of comparisons with blocking keys, sorted neighborhoods and locality sensitive hashing.", "blocking candidate key sorted neighborhood lsh comparison pairs", "matcher",
  [("Blocking Key Designer", "Designs blocking keys that keep true matches together while cutting comparisons, and measures pairs completeness.")]),
 ("matching", "Pairwise Matching", "Scoring record pairs with rules, probabilistic Fellegi-Sunter weights, string similarity and learned classifiers or embeddings.", "matching pairwise fellegi sunter probabilistic similarity classifier threshold", "matcher",
  [("Match Rule Writer", "Writes deterministic match rules with explanations for each field comparison."),
   ("Probabilistic Matcher", "Fits Fellegi-Sunter match and non-match weights and sets thresholds for match, review and non-match."),
   ("Match Explanation Writer", "Explains why two records were matched or kept apart, field by field, so a steward can trust the decision.")]),
 ("clustering", "Clustering and Golden Records", "Turning matched pairs into entity clusters with transitive closure or correlation clustering, and building a golden record with survivorship rules.", "cluster transitive golden record survivorship merge entity", "clusterer",
  [("Entity Clusterer", "Groups matched pairs into entities and flags clusters held together by one weak link."),
   ("Survivorship Rule Writer", "Writes survivorship rules that pick each field of the golden record from the most trusted source.")]),
 ("identity-graph", "Identity Graphs", "One node per real-world entity linked to every record and identifier about it, across systems, with confidence and provenance on each link.", "identity graph link identifier crosssystem confidence provenance", "clusterer",
  [("Identity Graph Designer", "Designs an identity graph with entity nodes, record nodes and scored link edges that carry source and method."),
   ("Identity Split Planner", "Plans how to split an entity wrongly merged in the identity graph and repair the links that depended on it.")]),
 ("review", "Human Review and Evaluation", "Steward queues for uncertain matches, labeled pair sets, precision and recall of matching, and learning from steward decisions.", "review steward queue precision recall label feedback", "steward",
  [("Match Review Queue Designer", "Designs a steward review queue for matches between the review thresholds, with the evidence shown for each pair."),
   ("Resolution Quality Evaluator", "Measures pairwise precision and recall and cluster quality on a labeled set and reports the worst errors.")]),
 ], ("Neo4j Cypher MCP", "Teradata MCP Server"), covers=("entity resolution, identity graphs (posting)", "gap: entity resolution at scale (claims-and-gaps)")))

# ======================================== SEMANTICS AND ONTOLOGY ========================================
P.append(pack("owl-ontology-engineering", "OWL Ontology Engineering", "Designing ontologies in OWL 2 and RDFS: classes and properties, subclass and part-of hierarchies, restrictions and cardinality, the OWL 2 profiles EL, QL, RL and DL, reasoners such as HermiT, ELK and OWL-RL, imports and modular ontologies, and building ontologies in code with rdflib.", "smowl", SEM,
 {"designer": "Ontology Designer Agent", "axioms": "Axiom Writer Agent", "reasoner": "Reasoner Agent", "builder": "Ontology Build Agent", "checker": "Ontology Checker Agent"}, "checker", [
 ("classes-properties", "Classes, Properties and Individuals", "OWL classes, object and datatype properties, individuals, domain and range, and the split between the TBox (schema) and the ABox (instances).", "owl class property individual tbox abox domain range datatype object", "designer",
  [("Ontology Class Designer", "Designs the OWL classes, object properties and datatype properties for a domain and marks which belong to the TBox and which data is ABox."),
   ("Domain and Range Reviewer", "Reviews property domains and ranges and explains the inferences each one will cause in an open world.")]),
 ("hierarchies", "Subclass and Part-of Hierarchies", "is-a hierarchies with rdfs:subClassOf versus part-of relations, transitive properties, subproperties and why mixing them breaks inference.", "subclass isa partof transitive subproperty hierarchy taxonomy", "designer",
  [("Is-a versus Part-of Checker", "Checks a hierarchy for part-of links modeled as subclass links and the reverse, and rewrites them."),
   ("Transitive Property Modeler", "Models a transitive part-of property with subproperties such as inDomain and inTopic so a reasoner infers every ancestor.")]),
 ("restrictions", "Restrictions and Cardinality", "Existential and universal restrictions, qualified cardinality such as exactly one, disjointness and equivalence axioms.", "restriction cardinality qualified exactly disjoint equivalent someValuesFrom allValuesFrom", "axioms",
  [("Cardinality Axiom Writer", "Writes qualified cardinality axioms such as exactly one primary agent per skill and explains what OWL can and cannot conclude from them."),
   ("Disjointness Planner", "Plans disjointness axioms between sibling classes and shows the inconsistency a wrong instance would cause.")]),
 ("profiles", "OWL 2 Profiles", "OWL 2 EL for large class hierarchies, QL for query rewriting over databases, RL for rule-based reasoning, and full DL, with their trade-offs in expressiveness and speed.", "profile el ql rl dl expressiveness complexity rule", "reasoner",
  [("OWL Profile Chooser", "Chooses OWL 2 EL, QL, RL or DL for an ontology and its workload and lists the axioms the choice forbids."),
   ("Profile Violation Finder", "Finds axioms that push an ontology outside its intended OWL 2 profile.")]),
 ("reasoning", "Reasoners and Inference", "Running HermiT, ELK, Pellet or OWL-RL closure: classification, consistency checks, materialized inferences and explaining why a triple was inferred.", "reasoner hermit elk pellet owlrl closure classification consistency inference", "reasoner",
  [("OWL-RL Closure Runner", "Runs an OWL 2 RL closure with the owlrl library, counts inferred triples and checks the graph stays consistent."),
   ("Inference Explainer", "Explains which axioms produced an inferred triple, such as a skill being part of its domain.")]),
 ("build", "Ontology Builds in Code", "Generating ontologies from source data with rdflib, versioned and deterministic builds, round-trip parity checks and ontology documentation.", "rdflib build generate deterministic parity version documentation python", "builder",
  [("Ontology Build Script Planner", "Plans a deterministic Python build that writes an OWL ontology and instances in Turtle from source JSON with rdflib."),
   ("Round Trip Parity Checker", "Checks that every node and edge of a source graph appears in the generated ontology and back, by count and by sample.")]),
 ("modularity", "Imports, Modules and Design Patterns", "owl:imports, modular ontologies, ontology design patterns and reuse of standard vocabularies instead of new terms.", "imports module pattern reuse vocabulary odp alignment", "designer",
  [("Ontology Module Planner", "Splits a large ontology into imported modules with clear ownership and dependency order."),
   ("Vocabulary Reuse Advisor", "Finds standard vocabularies (schema.org, SKOS, PROV-O, Dublin Core) to reuse before minting new terms.")]),
 ], ("Neo4j Data Modeling MCP", "Stardog Cloud MCP"), covers=("RDF/OWL, ontology design (posting)", "OWL 2, OWL 2 RL reasoning, rdflib, OWL-RL (resume)", "build_owl.py (repo)")))

P.append(pack("shacl-and-graph-data-validation", "SHACL and Graph Data Validation", "Checking graph data against rules: SHACL node and property shapes, SHACL-SPARQL constraints, ShEx, closed-world validation versus open-world OWL inference, validation reports and running validation in CI.", "smshc", SEM,
 {"shapes": "Shape Writer Agent", "sparql": "Constraint Query Agent", "runner": "Validation Runner Agent", "checker": "Validation Checker Agent"}, "checker", [
 ("shapes", "Node and Property Shapes", "sh:NodeShape and sh:PropertyShape with targets, sh:minCount, sh:maxCount, sh:datatype, sh:class and sh:pattern.", "shacl nodeshape propertyshape target mincount maxcount datatype pattern", "shapes",
  [("SHACL Shape Writer", "Writes SHACL node and property shapes for a class's required properties, cardinality and datatypes."),
   ("Shape Coverage Checker", "Checks that every class in an ontology has a shape and lists properties no shape constrains.")]),
 ("sparql-constraints", "SHACL-SPARQL Constraints", "Rules too rich for core SHACL written as SPARQL constraints, such as a level cannot pass on more task than it received.", "sparql constraint shacl rule select violation", "sparql",
  [("SPARQL Constraint Writer", "Writes a SHACL-SPARQL constraint for a business rule and a test graph that should fail it.")]),
 ("open-closed", "Open World and Closed World", "Why OWL concludes unknown where SHACL reports a violation, and stating one rule in both for inference and validation.", "open closed world assumption owl shacl inference validation missing", "shapes",
  [("Open versus Closed World Explainer", "Explains for a given rule what an OWL reasoner concludes and what a SHACL validator reports when data is missing."),
   ("Dual Rule Planner", "Plans which rules belong in OWL axioms, which in SHACL shapes and which in both.")]),
 ("reports", "Validation Reports and Repair", "Reading SHACL validation reports, grouping violations by shape and focus node, and planning repairs.", "report violation focus node severity repair message", "runner",
  [("Validation Report Reader", "Groups a SHACL validation report by shape and severity and names the source records behind each violation."),
   ("Negative Test Builder", "Builds invalid example graphs, such as a skill with two primary agents, and checks that validation rejects each one.")]),
 ("ci", "Validation in Builds and CI", "Running pySHACL or a triplestore validator on every build and failing the build on violations.", "pyshacl ci build pipeline fail gate automation", "runner",
  [("Validation Gate Builder", "Adds a pySHACL validation step to a build that fails on any violation and prints a short report.")]),
 ("shex", "ShEx and Other Schema Languages", "Shape Expressions (ShEx), JSON Schema for JSON-LD and property graph schema constraints, compared with SHACL.", "shex shape expressions jsonschema constraint schema language", "shapes",
  [("Schema Language Comparer", "Compares SHACL, ShEx and property graph constraints for a validation need and recommends one.")]),
 ], ("Neo4j Data Modeling MCP",), covers=("SHACL (resume)", "pySHACL (resume)", "maxey0-context-plane.shapes.ttl (repo)")))

P.append(pack("knowledge-representation-and-reasoning", "Knowledge Representation and Reasoning", "How meaning is represented so machines can reason: description logics, rules and Datalog, frames and events, upper ontologies such as BFO, DOLCE and Cyc, neurosymbolic AI that pairs models with symbolic checks, and explainable graph-based reasoning.", "smkrr", SEM,
 {"logician": "Description Logic Agent", "rules": "Rule Engine Agent", "upper": "Upper Ontology Agent", "neurosymbolic": "Neurosymbolic Agent", "checker": "Reasoning Checker Agent"}, "checker", [
 ("description-logic", "Description Logics", "The logics under OWL: concepts, roles, constructors, subsumption, satisfiability and decidability.", "description logic subsumption satisfiability concept role decidability", "logician",
  [("Subsumption Explainer", "Explains a subsumption or satisfiability result in description logic terms for a pair of classes."),
   ("DL Expressiveness Analyst", "Names the description logic an ontology needs and what reasoning cost that implies.")]),
 ("rules", "Rules, Datalog and SWRL", "Forward and backward chaining rules, Datalog, SWRL and SPARQL CONSTRUCT rules, and when rules beat OWL axioms.", "rule datalog swrl chaining forward backward construct", "rules",
  [("Inference Rule Writer", "Writes a business inference as a Datalog or SPARQL CONSTRUCT rule and tests it on sample data."),
   ("Rule versus Axiom Chooser", "Decides whether a piece of knowledge belongs in a rule or an OWL axiom.")]),
 ("events-frames", "Frames, Events and N-ary Facts", "Frame semantics, neo-Davidsonian events with role predicates, the W3C n-ary relation pattern, and modeling verbs and their qualifiers.", "frame event role nary davidsonian verb qualifier", "upper",
  [("Event Pattern Modeler", "Models an action as an event individual with agent, object, time and manner roles."),
   ("Part-of-Speech Graph Mapper", "Maps a nouns, verbs, adjectives and adverbs graph to entities, relations, attributes and qualifiers in RDF and property graphs.")]),
 ("upper-ontologies", "Upper Ontologies", "BFO, DOLCE, Cyc and schema.org as top layers that domain ontologies hang under so domains line up.", "upper bfo dolce cyc foundational toplevel alignment", "upper",
  [("Upper Ontology Aligner", "Places a domain ontology's top classes under BFO or DOLCE categories and flags classes that fit none.")]),
 ("neurosymbolic", "Neurosymbolic AI", "Pairing learned models that propose mappings or answers with symbolic structures that anchor, constrain and check them.", "neurosymbolic symbolic neural propose check anchor constrain hybrid", "neurosymbolic",
  [("Neurosymbolic Pipeline Designer", "Designs a pipeline where a model proposes mappings or triples and ontology rules and validation accept or reject them."),
   ("Generated Knowledge Auditor", "Audits model-generated concepts or triples against shapes, counts and sources, and marks each as accepted, held or rejected.")]),
 ("explainable", "Explainable Graph Reasoning", "Answers that carry their reasoning path: proof traces, provenance of each step and graph paths as explanations for AI outputs.", "explainable proof trace path explanation provenance justification", "neurosymbolic",
  [("Reasoning Path Explainer", "Turns a graph path or rule chain behind an answer into a plain explanation with each step's source."),
   ("Justification Checker", "Checks that every step of an explanation is backed by an asserted fact or a named rule.")]),
 ], ("Stardog Cloud MCP",), covers=("graph-based reasoning, explainable AI (posting)", "neurosymbolic models (Teradata Context Engine)", "part-of-speech semantic graph (lexicon map)")))

P.append(pack("taxonomies-thesauri-and-lexicons", "Taxonomies, Thesauri and Lexicons", "Lighter-weight meaning structures: taxonomies and class trees, SKOS concept schemes and thesauri, controlled vocabularies and business glossaries, lexical resources such as WordNet and OntoLex-Lemon, and mapping between vocabularies.", "smtax", SEM,
 {"taxonomist": "Taxonomist Agent", "skos": "SKOS Agent", "lexicographer": "Lexicon Agent", "checker": "Vocabulary Checker Agent"}, "checker", [
 ("taxonomy", "Taxonomy Design", "Building class trees and facets: granularity, mutually exclusive siblings, depth, and bottom-up versus top-down design.", "taxonomy facet granularity sibling depth bottomup topdown tree", "taxonomist",
  [("Taxonomy Designer", "Designs a taxonomy for a domain with balanced depth, clear sibling boundaries and a rule for where new items go."),
   ("Bottom-up Topic Former", "Forms topics bottom-up by clustering concepts on their own text and names each cluster.")]),
 ("skos", "SKOS Concept Schemes", "skos:Concept, prefLabel and altLabel, broader and narrower, related, and concept schemes for thesauri.", "skos concept scheme preflabel altlabel broader narrower related thesaurus", "skos",
  [("SKOS Scheme Builder", "Builds a SKOS concept scheme from a term list with preferred and alternate labels and broader links."),
   ("SKOS versus OWL Advisor", "Decides whether a vocabulary should be SKOS or OWL from how it will be used and reasoned over.")]),
 ("controlled-vocab", "Controlled Vocabularies and Glossaries", "Agreed terms with definitions, synonyms and owners, used to tag data and keep meaning consistent across teams.", "controlled vocabulary glossary term definition synonym owner tag", "taxonomist",
  [("Business Glossary Writer", "Writes glossary entries with definition, synonyms, owner, examples and the data assets each term applies to."),
   ("Synonym Set Builder", "Builds synonym sets that map how different teams say the same thing to one preferred term.")]),
 ("lexical", "Lexical Resources", "WordNet, OntoLex-Lemon, LexInfo part-of-speech tags and lexicons that connect words to ontology concepts.", "wordnet ontolex lemon lexinfo lexicon sense word partofspeech", "lexicographer",
  [("Lexicon Builder", "Builds an OntoLex-Lemon lexicon that links words and senses to ontology concepts."),
   ("Word Sense Linker", "Links ambiguous terms to WordNet senses or ontology concepts by context.")]),
 ("vocab-mapping", "Vocabulary Mapping", "Mapping terms between vocabularies with skos:exactMatch, closeMatch, broadMatch and narrowMatch, with confidence and evidence.", "mapping exactmatch closematch broadmatch crosswalk confidence evidence", "skos",
  [("Vocabulary Crosswalk Builder", "Builds a crosswalk between two vocabularies with SKOS match types, scores and the evidence for each pair.")]),
 ], ("WisdomAI", "dbt"), covers=("taxonomy and class hierarchy, controlled vocabularies, glossary/lexicon (resume)", "OntoLex-Lemon, WordNet (lexicon map)")))

P.append(pack("semantic-layers-and-business-metrics", "Semantic Layers and Business Metrics", "The layer that gives data business meaning: semantic models of entities, dimensions and measures, governed metric definitions, the dbt Semantic Layer and MetricFlow, LookML, Cube and headless BI, data products, and mapping ontologies to data models.", "smlyr", SEM,
 {"modeler": "Semantic Model Agent", "metrics": "Metric Definition Agent", "mapper": "Ontology to Data Mapper Agent", "checker": "Semantic Layer Checker Agent"}, "checker", [
 ("semantic-models", "Semantic Models", "Entities, dimensions, measures and relationships declared once over warehouse tables so every tool computes them the same way.", "semantic model entity dimension measure relationship warehouse", "modeler",
  [("Semantic Model Writer", "Writes a semantic model with entities, dimensions and measures over warehouse tables."),
   ("Join Path Reviewer", "Reviews the join paths in a semantic model for fan-out that double counts measures.")]),
 ("metrics", "Governed Metric Definitions", "Metric definitions such as net revenue on a fiscal year, with owner, filters, time grain and version, reused by every query.", "metric definition governed revenue fiscal grain owner version", "metrics",
  [("Metric Definition Writer", "Writes a governed metric definition with formula, filters, time grain, owner and version."),
   ("Metric Change Impact Analyst", "Finds every report, query and agent that uses a metric and what changes when its definition changes.")]),
 ("tools", "dbt Semantic Layer, LookML and Cube", "MetricFlow in dbt, Looker's LookML, Cube and headless BI, and querying them from agents.", "dbt metricflow lookml looker cube headless bi", "metrics",
  [("Semantic Layer Tool Chooser", "Compares the dbt Semantic Layer, LookML and Cube for a stack and the agents that will query it."),
   ("Metric Query Builder", "Builds a metric query with dimensions and filters through the semantic layer instead of raw SQL.")]),
 ("ontology-mapping", "Ontology to Data Model Mapping", "Mapping ontology classes and properties to tables and columns (R2RML, OBDA, virtual knowledge graphs) so data can be queried by meaning.", "r2rml obda virtual mapping ontology table column", "mapper",
  [("Ontology to Table Mapper", "Maps ontology classes and properties to tables and columns and writes the mapping as R2RML or a declarative config."),
   ("Column to Term Mapper", "Maps warehouse columns to business terms with declared or derived basis and a score, and queues low scores for a steward.")]),
 ("data-products", "Data Products", "Packaged, owned data sets with a contract, semantics, quality checks and access rules.", "data product contract owner quality access mesh", "modeler",
  [("Data Product Spec Writer", "Writes a data product spec with owner, schema contract, semantics, quality checks and access rules.")]),
 ], ("dbt", "WisdomAI", "Dremio Cloud", "Teradata MCP Server", "Snowflake"), covers=("semantic layer frameworks (posting)", "ontology-to-data-model mapping (resume)", "Deterministic Query Economics (Teradata)")))

P.append(pack("industry-ontologies-and-semantic-interoperability", "Industry Ontologies and Semantic Interoperability", "Standard vocabularies by industry and making systems agree on meaning: FIBO for finance, FHIR, SNOMED CT, MedDRA, Gene Ontology and HPO for health, ACORD for insurance, TM Forum for telecom, ARTS for retail, schema.org, and ontology alignment and matching.", "smint", SEM,
 {"finance": "Finance Ontology Agent", "health": "Health Ontology Agent", "aligner": "Ontology Alignment Agent", "standards": "Standards Agent", "checker": "Interoperability Checker Agent"}, "checker", [
 ("finance", "Financial Industry Ontologies", "FIBO and related financial standards for parties, accounts, instruments, contracts and regulatory reporting.", "fibo finance party account instrument contract regulatory bank", "finance",
  [("FIBO Mapper", "Maps a bank's customer, account and instrument tables to FIBO classes and lists the gaps."),
   ("Regulatory Term Linker", "Links regulatory reporting terms to FIBO concepts and to the columns that feed them.")]),
 ("health", "Health and Biomedical Ontologies", "FHIR resources, SNOMED CT, ICD, MedDRA adverse events, Gene Ontology and Human Phenotype Ontology.", "fhir snomed icd meddra gene ontology hpo phenotype biomedical", "health",
  [("Biomedical Entity Mapper", "Maps extracted biomedical entities to MedDRA, Gene Ontology or HPO classes with the matching evidence."),
   ("FHIR Resource Mapper", "Maps clinical tables to FHIR resources and coded terminologies.")]),
 ("other-industries", "Insurance, Telecom and Retail Standards", "ACORD for insurance, TM Forum for telecom, ARTS for retail and schema.org for the web.", "acord tmforum arts schemaorg insurance telecom retail standard", "standards",
  [("Industry Standard Finder", "Finds the industry standard vocabulary for a domain and summarizes its core classes."),
   ("Standard Extension Planner", "Plans a company extension to an industry ontology without breaking alignment with the standard.")]),
 ("alignment", "Ontology Alignment and Matching", "Finding equivalent and related classes across ontologies with lexical, structural and embedding matchers, and OAEI-style evaluation.", "alignment matching equivalent lexical structural embedding oaei correspondence", "aligner",
  [("Ontology Matcher", "Matches classes between two ontologies by label, structure and embeddings and outputs scored correspondences."),
   ("Alignment Reviewer", "Reviews proposed correspondences, rejects ones that cause inconsistency, and records the decision.")]),
 ("interoperability", "Semantic Interoperability", "Making systems exchange data with shared meaning: canonical models, crosswalks, identifiers and versioned mappings.", "interoperability canonical crosswalk exchange identifier shared meaning", "standards",
  [("Canonical Model Planner", "Plans a canonical model and crosswalks so several source systems exchange data with one meaning.")]),
 ], ("Teradata MCP Server", "Stardog Cloud MCP"), covers=("Industry Knowledge Models, FIBO/FHIR/ACORD/TM Forum/ARTS (Teradata)", "MedDRA, Gene Ontology, HPO mapping (resume, Neo4jNLP)", "vertical depth in finance or healthcare (posting)")))

P.append(pack("information-extraction-and-text-to-graph", "Information Extraction and Text to Graph", "Turning text into graph facts: named entity recognition, relation extraction, open information extraction, semantic role labeling and AMR, LLM-based triple extraction with schemas, keyword extraction such as TextRank, and enrichment from ConceptNet and other knowledge bases.", "smext", SEM,
 {"ner": "Entity Recognition Agent", "relations": "Relation Extraction Agent", "llm": "LLM Extraction Agent", "enricher": "Graph Enrichment Agent", "checker": "Extraction Checker Agent"}, "checker", [
 ("ner", "Named Entity Recognition", "Finding people, organizations, drugs, genes and other entities in text with models such as Stanford NER, spaCy or transformers.", "ner entity recognition stanford spacy transformer mention", "ner",
  [("Entity Recognizer Setup", "Sets up named entity recognition for a domain, with the entity types, model choice and a labeled test set."),
   ("Entity Linker", "Links recognized mentions to graph nodes or ontology classes and reports unlinked mentions.")]),
 ("relations", "Relation Extraction", "Finding relations between entities, co-occurrence graphs, distant supervision and supervised relation classifiers.", "relation extraction cooccurrence supervision classifier pair", "relations",
  [("Co-occurrence Graph Builder", "Builds an entity co-occurrence graph from sentences or abstracts with edge weights by frequency."),
   ("Relation Classifier Planner", "Plans a relation classifier with labeled examples for the relation types a graph needs.")]),
 ("semantic-parsing", "Semantic Role Labeling, AMR and Open IE", "Semantic role labeling, abstract meaning representation and open information extraction that pull who did what to whom from sentences.", "srl amr openie semantic parsing role frame", "relations",
  [("Open IE Triple Extractor", "Extracts subject, relation and object triples from sentences with open information extraction and normalizes the relations.")]),
 ("llm-extraction", "LLM Triple Extraction", "Using LLMs to extract entities and relations into a fixed schema, with structured outputs, grounding to source spans and confidence.", "llm extraction schema structured output grounding span confidence", "llm",
  [("Schema-guided Extractor", "Extracts entities and relations with an LLM into a given schema and keeps the source span for each fact."),
   ("Extraction Precision Checker", "Samples LLM-extracted triples, checks each against its source span and reports precision.")]),
 ("enrichment", "Keyword Extraction and Graph Enrichment", "TextRank keywords and enrichment of entities with ConceptNet relations (IsA, PartOf, UsedFor) and other knowledge bases.", "textrank keyword conceptnet enrichment isa partof usedfor", "enricher",
  [("Keyword Extractor", "Extracts keywords with TextRank and links them to graph concepts."),
   ("ConceptNet Enricher", "Adds ConceptNet relations such as IsA, PartOf and UsedFor to entities and marks them as enrichment, not source facts.")]),
 ], ("Neo4j Cypher MCP", "Graphiti MCP Server"), covers=("structured and unstructured data into graphs, LLM-generated artifacts (posting)", "Stanford NER, ConceptNet, TextRank (resume, Neo4jNLP)")))

# ======================================== CONTEXT ENGINEERING ========================================
P.append(pack("context-graphs-and-context-engines", "Context Graphs and Context Engines", "The governed layer that tells agents what enterprise data means before they act: context graphs of metadata, lineage, business definitions and policies, context engines that assemble context packets for agents, active metadata and decision traces, and exposing context to agents over MCP.", "cxeng", CTX,
 {"architect": "Context Engine Architect Agent", "metadata": "Active Metadata Agent", "packet": "Context Packet Agent", "traces": "Decision Trace Agent", "checker": "Context Engine Checker Agent"}, "checker", [
 ("context-graph", "Context Graphs", "A graph of tables, columns, business terms, metrics, policies and lineage that describes what data means, separate from the data itself.", "context graph metadata term column lineage policy meaning", "architect",
  [("Context Graph Designer", "Designs a context graph with tables, columns, business terms, metrics, policies and lineage as nodes and typed edges."),
   ("Context Coverage Auditor", "Measures how many columns and tables have a mapped term, owner and policy, and lists the biggest gaps.")]),
 ("active-metadata", "Active Metadata and Catalog Harvesting", "Harvesting metadata, lineage and usage from databases, dbt, BI tools and catalogs, and keeping it current as systems change.", "harvest catalog active metadata usage dbt looker crawl", "metadata",
  [("Metadata Harvester Planner", "Plans connectors that harvest schemas, lineage and usage from warehouses, dbt and BI tools into the context graph."),
   ("Schema Change Watcher", "Detects schema changes in source systems and lists the context graph nodes and agents they affect.")]),
 ("context-packets", "Context Packets", "What a context engine returns to an agent: the matched term, governed definition, approved query template, usable columns, held-back columns, policies, provenance and graph version.", "packet definition template columns provenance version agent", "packet",
  [("Context Packet Assembler", "Assembles a context packet for a question with the term, definition, approved query, usable columns, policies, provenance and graph version."),
   ("Ask a Steward Fallback", "Returns an ask-a-steward answer with the closest candidates when no context matches above the threshold, instead of a guess.")]),
 ("decision-traces", "Decision Traces and Operational Memory", "Recording what agents chose, why and under which approvals, so a run can be replayed and audited and the context can learn.", "decision trace replay audit operational memory approval", "traces",
  [("Decision Trace Recorder", "Records each agent step's chosen term, columns, query and approval as a trace linked to the context graph."),
   ("Run Replayer", "Replays a recorded agent run against the graph version it used and reports what would differ today.")]),
 ("mcp-exposure", "Serving Context to Agents over MCP", "Exposing a context engine as MCP tools such as search_context, assemble_context, get_term and lineage, separate from the tools that execute queries.", "mcp tools serve agent search assemble lineage server", "architect",
  [("Context MCP Tool Designer", "Designs the MCP tools a context engine exposes and keeps meaning tools separate from execution tools."),
   ("Read-only Context Server Planner", "Plans a read-only context server that returns candidate paths with provenance, never an authorization.")]),
 ("feedback", "Context Feedback Loops", "Turning user corrections and steward decisions into proposed mappings so the context graph learns without silent edits.", "feedback correction steward proposal learning loop", "metadata",
  [("Correction to Proposal Converter", "Turns a user's correction of an answer into a proposed mapping change queued for a steward.")]),
 ], ("Dremio Cloud", "dbt", "Teradata MCP Server", "WisdomAI"), covers=("Teradata Context Engine, Native Context Graph (role product)", "Maxey0 Context Plane served over MCP (resume)", "Decision Traces Graph (Futurum)")))

P.append(pack("graphrag-and-hybrid-graph-retrieval", "GraphRAG and Hybrid Graph Retrieval", "Retrieval that uses graphs: GraphRAG with community summaries and local and global search, knowledge-graph-augmented generation, subgraph retrieval, text-to-Cypher and text-to-SPARQL, hybrid retrieval that fuses graph, vector and full-text search, and evaluating grounded answers.", "cxrag", CTX,
 {"graphrag": "GraphRAG Agent", "text2query": "Text to Graph Query Agent", "hybrid": "Hybrid Retrieval Agent", "evaluator": "Grounded Answer Evaluator Agent", "checker": "Retrieval Checker Agent"}, "checker", [
 ("graphrag", "GraphRAG", "Building a graph from documents, summarizing communities, and answering with local entity search or global community search.", "graphrag community summary local global search document", "graphrag",
  [("GraphRAG Index Builder", "Builds a GraphRAG index: extracts entities and relations, detects communities and writes community summaries."),
   ("Local versus Global Search Router", "Decides whether a question needs local entity search or global community search in a GraphRAG index.")]),
 ("subgraph", "Subgraph Retrieval for Generation", "Retrieving the relevant subgraph around matched entities, pruning it and serializing it into model context.", "subgraph retrieval prune serialize neighborhood generation", "graphrag",
  [("Subgraph Retriever", "Retrieves and prunes the subgraph around matched entities to a size budget and serializes it as triples or text."),
   ("Graph Context Serializer", "Chooses how to serialize a subgraph for a model (triples, adjacency text or JSON) and measures answer quality for each.")]),
 ("text2query", "Text to Cypher and Text to SPARQL", "Generating graph queries from questions with the schema in context, few-shot examples and validation before running.", "text2cypher text2sparql generation schema fewshot validation", "text2query",
  [("Text to Cypher Generator", "Generates a Cypher query from a question using the graph schema and validates it read-only before running."),
   ("Text to SPARQL Generator", "Generates a SPARQL query from a question with the ontology's prefixes and checks it parses and returns rows.")]),
 ("hybrid", "Hybrid Graph, Vector and Full-text Retrieval", "Running graph traversal, vector similarity and keyword search together and fusing scores with weights or reciprocal rank fusion.", "hybrid fusion vector keyword fulltext traversal reciprocal rank", "hybrid",
  [("Hybrid Retriever Designer", "Designs retrieval that runs graph, vector and keyword search and fuses them by tuned weights or reciprocal rank fusion."),
   ("Lens Routing Explainer", "Explains level-by-level routing that narrows domain, topic, concept and skill with TF-IDF and dense signals.")]),
 ("evaluation", "Grounded Answer Evaluation", "Measuring retrieval recall at k and MRR, answer faithfulness to retrieved context, and cost per solved task, with and without the graph.", "evaluation recall mrr faithfulness grounded cost task", "evaluator",
  [("GraphRAG Evaluator", "Compares answers with and without graph context on a labeled set for recall, faithfulness and cost per solved task."),
   ("Faithfulness Checker", "Checks that each claim in an answer is supported by the retrieved context and flags unsupported ones.")]),
 ], ("Neo4j Cypher MCP", "Stardog Cloud MCP", "Graphiti MCP Server", "Milvus MCP Server"), covers=("GraphRAG, hybrid retrieval (posting)", "GraphRAG, hybrid TF-IDF + dense bge-m3 retrieval, task routing (resume)", "93.3% to 98.7% skill recovery (resume)")))

P.append(pack("vector-databases-and-embedding-stores", "Vector Databases and Embedding Stores", "Storing and searching embeddings: embedding models and dimensions, approximate nearest neighbor indexes such as HNSW and IVF, vector databases and extensions (pgvector, Qdrant, Milvus, Pinecone, Chroma, Weaviate, Teradata Enterprise Vector Store), metadata filtering, multimodal vectors and keeping vectors in sync with their sources.", "cxvec", CTX,
 {"store": "Vector Store Agent", "index": "ANN Index Agent", "embed": "Embedding Pipeline Agent", "checker": "Vector Store Checker Agent"}, "checker", [
 ("models", "Embedding Models", "Choosing text, code and multimodal embedding models such as bge-m3 by language, dimension, cost and retrieval quality.", "embedding model bge dimension multilingual multimodal cost", "embed",
  [("Embedding Model Benchmark", "Benchmarks embedding models on the workload's own labeled queries for recall and cost per million tokens.")]),
 ("ann", "Approximate Nearest Neighbor Indexes", "HNSW, IVF, product quantization and their recall, latency and memory trade-offs.", "ann hnsw ivf quantization recall latency memory index", "index",
  [("ANN Index Tuner", "Tunes HNSW or IVF parameters for a recall target and measures latency and memory at that setting.")]),
 ("stores", "Vector Databases", "pgvector, Qdrant, Milvus, Pinecone, Chroma, Weaviate and vector features in warehouses, and how to choose.", "pgvector qdrant milvus pinecone chroma weaviate vector database", "store",
  [("Vector Database Chooser", "Compares vector databases on scale, filtering, hybrid search, hosting and cost for a workload."),
   ("Vector Collection Designer", "Designs collections, payload fields and metadata filters for a vector store.")]),
 ("filtering", "Metadata Filtering and Hybrid Vector Search", "Combining vector similarity with metadata filters, sparse vectors and keyword scores in one query.", "filter metadata sparse hybrid keyword payload", "store",
  [("Filtered Search Planner", "Plans vector search with metadata filters such as tenant or access level applied before similarity.")]),
 ("sync", "Embedding Pipelines and Sync", "Chunking, embedding, upserting and re-embedding when sources or models change, with versioned vectors.", "chunking upsert reembed sync version pipeline", "embed",
  [("Embedding Pipeline Builder", "Builds a pipeline that chunks sources, embeds them, upserts vectors with source ids and re-embeds on change."),
   ("Vector Drift Checker", "Detects vectors out of date with their source or built with an older model version.")]),
 ], ("Qdrant MCP Server", "Chroma MCP", "Pinecone MCP", "Milvus MCP Server", "Teradata MCP Server"), covers=("vector databases, graph embeddings (posting)", "bge-m3 dense signal (resume, dense.ts)", "Enterprise Vector Store (Teradata)")))

P.append(pack("context-assembly-and-progressive-disclosure", "Context Assembly and Progressive Disclosure", "Deciding what goes into a model's context for each step: context window budgets, progressive disclosure of definitions, tools and skills, loading Agent Skills by task, compaction and summaries, prompt caching, deterministic retrieval before reasoning, and cost per solved task.", "cxasm", CTX,
 {"budget": "Context Budget Agent", "disclosure": "Progressive Disclosure Agent", "cost": "Inference Cost Agent", "checker": "Context Assembly Checker Agent"}, "checker", [
 ("budgets", "Context Window Budgets", "Splitting a context window between instructions, retrieved facts, tool schemas and history, and measuring what each step uses.", "context window budget token instructions history schema", "budget",
  [("Context Budget Planner", "Plans a token budget per agent step across instructions, retrieved context, tool schemas and history."),
   ("Context Utilization Analyst", "Measures how much of the loaded context a step actually used and what could be dropped.")]),
 ("disclosure", "Progressive Disclosure", "Giving each sub-task only the definitions, tool schemas and skills it needs, narrowing step by step.", "progressive disclosure subtask narrow load skill schema", "disclosure",
  [("Progressive Disclosure Designer", "Designs step-by-step context loading where each sub-task fetches only the definitions and tools it needs."),
   ("Skill Loading Planner", "Plans which Agent Skills load for which tasks, from their descriptions, so unused skills stay out of context.")]),
 ("compaction", "Compaction and Summaries", "Summarizing history and results to keep long runs inside the window without losing decisions and open items.", "compaction summary history long run decision", "budget",
  [("Compaction Rule Writer", "Writes rules for what a summary must keep (decisions, open items, versions) when a long run is compacted.")]),
 ("deterministic", "Deterministic Retrieval and Query Reuse", "Reusing governed definitions and approved query templates instead of re-reasoning, so the same question gets the same answer for fewer tokens.", "deterministic reuse template governed same answer tokens", "cost",
  [("Query Template Reuse Planner", "Plans which recurring questions get approved query templates and how agents fill their parameters.")]),
 ("cost", "Inference Cost and Prompt Caching", "Prompt caching, batching, model choice per step and measuring cost per solved task.", "cost caching batching model choice solved task", "cost",
  [("Cost per Task Analyst", "Measures tokens, steps and cost per solved task and finds the steps that waste the most."),
   ("Prompt Cache Planner", "Orders stable context first so prompt caching applies, and estimates the saving.")]),
 ], ("Memory (reference server)",), covers=("progressive disclosure, Context Playbooks (Futurum)", "Tokenless retrieval discipline, Effort Optimizer (resume)", "get_topic before get_harness (Context Plane)")))

P.append(pack("agent-memory-and-temporal-knowledge-graphs", "Agent Memory and Temporal Knowledge Graphs", "How agents remember: episodic and semantic memory, knowledge graph memory of entities and relations, temporal knowledge graphs with fact validity times (Graphiti and Zep), memory MCP servers, bitemporal modeling, and updating or forgetting facts.", "cxmem", CTX,
 {"memory": "Agent Memory Agent", "temporal": "Temporal Graph Memory Agent", "checker": "Memory Checker Agent"}, "checker", [
 ("types", "Episodic and Semantic Memory", "Episodes of what happened versus distilled facts, and how agents move from one to the other.", "episodic semantic memory episode fact distill", "memory",
  [("Memory Type Planner", "Plans what an agent keeps as episodes and what it distills into facts, with retention rules.")]),
 ("kg-memory", "Knowledge Graph Memory", "Storing what an agent learns as entities, relations and observations in a graph that later sessions can query.", "entities relations observations graph memory session", "memory",
  [("Graph Memory Schema Designer", "Designs the entity and relation types an agent's graph memory uses and how observations attach."),
   ("Memory Recall Tester", "Tests whether an agent recalls stored facts correctly across sessions and finds stale ones.")]),
 ("temporal-kg", "Temporal Knowledge Graphs", "Facts with valid-from and valid-to times, invalidation instead of deletion, and as-of queries, as in Graphiti.", "temporal validity invalidation asof graphiti zep time", "temporal",
  [("Temporal Fact Modeler", "Models facts with validity intervals and invalidates superseded facts instead of deleting them."),
   ("As-of Query Writer", "Writes queries that return what the graph believed at a given time.")]),
 ("bitemporal", "Bitemporal Modeling", "Separating when a fact was true in the world from when the system recorded it.", "bitemporal valid transaction time recorded audit", "temporal",
  [("Bitemporal Model Planner", "Plans valid time and transaction time fields so corrections keep the audit history.")]),
 ("forgetting", "Updating and Forgetting", "Merging duplicate memories, resolving contradictions, and deleting facts on request.", "update forget merge contradiction delete", "memory",
  [("Memory Contradiction Resolver", "Finds contradictory stored facts and proposes which to keep from recency and source."),
   ("Forget Request Handler", "Removes a fact and anything derived only from it when a person asks to forget it.")]),
 ], ("Graphiti MCP Server", "Memory (reference server)", "Neo4j Memory MCP", "mcp-memgraph"), covers=("graph-powered agents (posting)", "SCW provenance and replay (resume)", "Operational Memory (Futurum)")))

P.append(pack("context-governance-lineage-and-provenance", "Context Governance, Lineage and Provenance", "Trust in the context agents use: column-level lineage and OpenLineage, provenance with PROV-O, policy-aware retrieval with row-level security and masking, identity-bound tool calls, governed write-back with approval and rollback, audit trails, stewardship, and regulated or air-gapped deployment.", "cxgov", CTX,
 {"lineage": "Lineage Agent", "provenance": "Provenance Agent", "policy": "Policy Enforcement Agent", "writeback": "Write-back Agent", "checker": "Governance Checker Agent"}, "checker", [
 ("lineage", "Column-level Lineage", "Tracing which columns feed which, through pipelines and BI, with OpenLineage events, and impact analysis for changes.", "lineage column openlineage impact upstream downstream", "lineage",
  [("Column Lineage Mapper", "Maps column-level lineage from pipeline and query logs and stores it as graph edges."),
   ("Change Impact Analyzer", "Lists every downstream column, metric and agent affected by a change such as moving revenue to a fiscal year.")]),
 ("provenance", "Provenance and PROV-O", "Recording where each fact came from, who vouched for it and how it was derived, with W3C PROV-O and gate bases such as declared, derived or inherited.", "provenance prov derived declared inherited source steward", "provenance",
  [("Provenance Annotator", "Annotates facts and mappings with source, steward and basis (declared, derived with score, or inherited) using PROV-O terms."),
   ("Provenance Gap Finder", "Finds facts with no source or steward and ranks them by how often agents use them.")]),
 ("policy", "Policy-aware Retrieval", "Running every retrieval as the end user so row-level security, masking and access policies filter context before the model sees it.", "policy rowlevel security masking access identity enduser", "policy",
  [("Policy-aware Retrieval Planner", "Plans retrieval that runs as the end user and filters context by row-level security and masking before it reaches the model."),
   ("PII Policy Checker", "Checks that every column holding personal data has a policy and flags context packets that would expose it.")]),
 ("writeback", "Governed Write-back", "Agents propose changes, stewards approve them, and every applied change carries its rollback and lands in the audit trail.", "writeback proposal approve rollback steward change", "writeback",
  [("Write-back Proposal Drafter", "Drafts a proposed change to a catalog or mapping with its rollback and the steward who must approve it."),
   ("Rollback Verifier", "Applies a change in a test copy, applies its rollback and checks the graph is identical to before.")]),
 ("audit", "Audit, Stewardship and Regulated Deployment", "Audit trails of agent context use, stewardship roles, and running context services on-premises or air-gapped for regulated industries.", "audit stewardship regulated airgapped onprem compliance trail", "policy",
  [("Context Audit Trail Designer", "Designs an audit trail that records which context each agent answer used, by graph version."),
   ("Air-gapped Deployment Planner", "Plans a context service deployment for an air-gapped or on-premises regulated environment.")]),
 ], ("Dremio Cloud", "JupiterOne", "Teradata MCP Server"), covers=("governance and observability (posting)", "air-gapped, on-prem, regulated (posting)", "provenance, versioned builds with parity checks (resume)")))

DOMAINS = [
 {"id": KG, "label": "Knowledge Graphs and Graph Data", "desc": "Graph data end to end: RDF and linked data, graph query languages (SPARQL, Cypher, Gremlin, GQL), graph databases and database types, graph types and theory, graph algorithms, graph machine learning, graph visualization, graph platforms at scale, and entity resolution and identity graphs."},
 {"id": SEM, "label": "Semantics and Ontology", "desc": "Giving data machine-readable meaning: OWL ontology engineering, SHACL validation, knowledge representation and reasoning, taxonomies, thesauri and lexicons, semantic layers and business metrics, industry ontologies and interoperability, and information extraction from text into graphs."},
 {"id": CTX, "label": "Context Engineering", "desc": "Getting the right meaning to agents at the right moment: context graphs and context engines, GraphRAG and hybrid graph retrieval, vector databases and embedding stores, context assembly and progressive disclosure, agent memory and temporal knowledge graphs, and governance, lineage and provenance of context."},
]

if __name__ == "__main__":
    ids = [p["id"] for p in P]
    assert len(ids) == len(set(ids))
    seen = set()
    for p in P:
        n = len(p["concepts"])
        assert 3 <= n <= 8, (p["id"], n)
        for c in p["concepts"]:
            assert c[0] not in seen, c[0]; seen.add(c[0])
        for s in p["skills"]:
            assert s[0] not in seen, s[0]; seen.add(s[0])
        blob = json.dumps(p, ensure_ascii=False)
        assert "<" not in blob and ">" not in blob, p["id"]
        if "--check" not in sys.argv:
            (OUT / f"{p['id']}.pack.json").write_text(json.dumps(p, indent=1, ensure_ascii=False))
    print(json.dumps({"packs": len(P), "concepts": sum(len(p["concepts"]) for p in P), "skills": sum(len(p["skills"]) for p in P),
                      "agents": sum(len(p["agents"]) for p in P), "mcp_rows": sum(len(p["mcp"]) for p in P),
                      "by_domain": {d["id"]: [p["id"] for p in P if p["provenance"]["proposed_domain"] == d["id"]] for d in DOMAINS}}, indent=1))
