const awsIot = require("aws-iot-device-sdk");
const mysql = require("mysql2/promise");
require("dotenv").config();

// 1. Configuração da conexão com o Banco de Dados RDS
const dbConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: parseInt(process.env.DB_PORT || "3306"),
};

// 2. Configuração da conexão com o AWS IoT Core
const device = awsIot.device({
  host: process.env.IOT_ENDPOINT,
  clientId: process.env.IOT_CLIENT_ID,
  keyPath: process.env.KEY_FILE,
  certPath: process.env.CERT_FILE,
  caPath: process.env.CA_FILE,
});

// Função principal para rodar a aplicação
async function startApp() {
  try {
    // Testar conexão com o banco de dados antes de ouvir o IoT Core
    const connection = await mysql.createConnection(dbConfig);
    console.log(" Conectado com sucesso ao banco de dados RDS!");
    await connection.end();

    // Conectar ao AWS IoT Core
    device.on("connect", function () {
      console.log(" Conectado com sucesso ao AWS IoT Core!");
      // Inscreve no tópico para ouvir as mensagens
      device.subscribe(process.env.IOT_TOPIC);
      console.log(` Inscrito no tópico: ${process.env.IOT_TOPIC}`);
    });

    // Evento disparado quando chega uma mensagem no tópico
    device.on("message", async function (topic, payload) {
      console.log(` Nova mensagem recebida no tópico [${topic}]`);

      try {
        // Converte a mensagem recebida para JSON
        const data = JSON.parse(payload.toString());
        console.log("Dados da mensagem:", data);

        // Conectar ao banco para inserir o registro
        const conn = await mysql.createConnection(dbConfig);

        // Exemplo de INSERT (Ajuste os nomes das colunas conforme sua tabela)
        const query =
          "INSERT INTO leituras (sensor_id, valor, data_registro) VALUES (?, ?, NOW())";
        const values = [data.sensor_id, data.valor];

        await conn.execute(query, values);
        console.log(" Dados salvos no banco de dados com sucesso!");
        await conn.end();
      } catch (err) {
        console.error(
          " Erro ao processar mensagem ou salvar no banco:",
          err.message,
        );
      }
    });

    device.on("error", function (error) {
      console.error(" Erro na conexão com o IoT Core:", error);
    });
  } catch (error) {
    console.error(" Erro crítico ao iniciar aplicação:", error.message);
    process.exit(1);
  }
}

// Inicia o serviço
startApp();
