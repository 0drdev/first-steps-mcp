import { Server } from "@modelcontextprotocol/sdk/server/index.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { CallToolRequestSchema, ListToolsRequestSchema, ListResourcesRequestSchema, ReadResourceRequestSchema } from "@modelcontextprotocol/sdk/types.js";

// 1. Instanciamos el servidor indicando que soportará 'tools' (herramientas)
const server = new Server(
    { name: "servidor-mcp", version: "1.0.0" },
    { capabilities: { tools: {}, resources: {} } }
)

server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
        resources: [
            {
                uri: "file:///wsl/n8n/logs/error.log",
                name: "Logs del contenedor n8n",
                mimeType: "text/plain",
                description: "Últimos registros del sistema n8n en Docker"
            }
        ]
    };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (request.params.uri === "file:///wsl/n8n/logs/error.log") {
        return {
            contents: [
                {
                    uri: request.params.uri,
                    mimeType: "text/plain",
                    text: "[2026-03-14 21:00] ERROR: Falla de conexión a la API.\n[2026-03-14 21:05] WARN: Reintento de webhook."
                }
            ]
        };
    }
    throw new Error("Recurso no encontrado");
});

server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "obtener_clima_local",
                description: "Devuelve el clima actual simulado",
                inputSchema: {
                    type: "object",
                    properties: {
                        ciudad: {
                            type: "string",
                            description: "El nombre de la ciudad para consultar el clima"
                        }
                    },
                    required: ["ciudad"],
                },
            },
            {
                name: "buscar_pokemon",
                description: "Busca información real de un Pokémos usando la PokeAPI",
                inputSchema: {
                    type: "object",
                    properties: {
                        nombre: { type: "string", description: "Nombre del Pokémon en minúsculas (ej. pikachu)" }
                    },
                    required: ["nombre"]
                }
            },
            {
                name: "iniciar_automatizacion",
                description: "Inicia un flujo de trabajo complejo en n8n",
                inputSchema: {
                    type: "object",
                    properties: {
                        mensaje: { type: "string", description: "Mensaje o instrucción para el flujo" }
                    },
                    required: ["mensaje"],
                }
            }
        ],
    };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const toolName = request.params.name;
    const args = request.params.arguments;

    if (toolName === "obtener_clima_local") {
        // Devolvemos contenido del clima
        return { content: [{ type: "text", text: `El clima actual en ${args.ciudad} es 25°C y soleado.` }] };

    } else if (toolName === "buscar_pokemon") {
        // 1. Hacemos la petición a la API real
        const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${args.nombre}`);
        // Si no responde, devolvemos que no se encontro
        if (!response.ok) {
            return { content: [{ type: "text", text: `Error: No se encontró el Pokémon ${args.nombre}` }] };
        }
        // Capturamos la data
        const data = await response.json();

        // 2. extraer los datos reales 
        // Extrae el 'name', el 'weight' (peso) y el 'height' (altura) del objeto 'data'
        const nombreReal = data.name;
        const peso = data.weight;
        const altura = data.height;

        return {
            content: [{ type: "text", text: `Pokémon: ${nombreReal}. Peso: ${peso}. Altura: ${altura}.` }],
        };
    } else if (toolName === "iniciar_automatizacion") {
        const mensajeIA = request.params.arguments.mensaje;

        // Hacemos el POST al webhook de prueba de n8n
        const response = await fetch("http://localhost:5678/webhook-test/ia-trigger", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mensaje: mensajeIA })
        });

        const data = await response.json();

        return {
            content: [{ type: "text", text: `n8n respondió: ${JSON.stringify(data)}` }],
        };
    }

    throw new Error("Herramienta no encontrada");
});

// 2. Conectamos el servidor a la entrada/salida estandár
async function main() {
    const transport = new StdioServerTransport()
    await server.connect(transport)

    // Usamos console.error para no corromper el canal de datos stdio
    console.error("🚀 Servidor MCP inicializado y esperando instrucciones de la IA vía stdio...");
}

main().catch(console.error);