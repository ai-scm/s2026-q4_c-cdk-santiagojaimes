import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';

/** Nombre del archivo que se sube al bucket y su contenido. */
export const ARCHIVO_HOLA = 'hola.txt';
export const CONTENIDO_HOLA = 'hola mundo';

/**
 * Stack del assignment de CDK del semillero.
 *
 * Parte 1 (tutorial oficial "Create your first AWS CDK app"):
 *   - Una función Lambda en Node.js 24 con código en línea.
 *   - Una Function URL pública para invocarla con curl.
 *
 * Parte 2 (modificación pedida en el assignment):
 *   - Un bucket S3.
 *   - Un archivo hola.txt con el texto "hola mundo", subido de forma
 *     automática por CDK en cada despliegue (BucketDeployment).
 */
export class HelloCdkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ------------------------------------------------------------------
    // Parte 1: Lambda del tutorial
    // ------------------------------------------------------------------

    // Función Lambda. El paso 11 del tutorial cambia el mensaje de
    // 'Hello World!' a 'Hello CDK!'; esta es la versión final.
    // El tutorial usa NODEJS_20_X, pero ese runtime está obsoleto en Lambda
    // desde abril de 2026; se usa Node.js 24 (el tutorial admite cualquier
    // runtime de Node.js soportado).
    const myFunction = new lambda.Function(this, 'HelloWorldFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
        exports.handler = async function(event) {
          return {
            statusCode: 200,
            body: JSON.stringify('Hello CDK!'),
          };
        };
      `),
    });

    // URL pública de la función (sin autenticación, como en el tutorial).
    // Por eso hay que destruir el stack al terminar la práctica.
    const myFunctionUrl = myFunction.addFunctionUrl({
      authType: lambda.FunctionUrlAuthType.NONE,
    });

    // ------------------------------------------------------------------
    // Parte 2: bucket S3 con el archivo "hola mundo"
    // ------------------------------------------------------------------

    // Bucket privado y cifrado. RemovalPolicy.DESTROY y autoDeleteObjects
    // permiten que `cdk destroy` lo elimine aunque tenga archivos; sin esto
    // el bucket quedaría huérfano en la cuenta.
    const bucket = new s3.Bucket(this, 'SemilleroBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Sube hola.txt al bucket durante el despliegue. CDK empaqueta el
    // contenido como un asset y un custom resource lo copia al bucket.
    new s3deploy.BucketDeployment(this, 'DeployHolaMundo', {
      sources: [s3deploy.Source.data(ARCHIVO_HOLA, CONTENIDO_HOLA)],
      destinationBucket: bucket,
      contentType: 'text/plain; charset=utf-8',
    });

    // ------------------------------------------------------------------
    // Salidas que se imprimen al terminar `cdk deploy`
    // ------------------------------------------------------------------

    new cdk.CfnOutput(this, 'myFunctionUrlOutput', {
      value: myFunctionUrl.url,
      description: 'URL pública de la función Lambda',
    });

    new cdk.CfnOutput(this, 'BucketNameOutput', {
      value: bucket.bucketName,
      description: 'Nombre del bucket S3 creado por CDK',
    });

    new cdk.CfnOutput(this, 'HolaMundoS3UriOutput', {
      value: `s3://${bucket.bucketName}/${ARCHIVO_HOLA}`,
      description: 'Ruta del archivo hola.txt en S3',
    });
  }
}
