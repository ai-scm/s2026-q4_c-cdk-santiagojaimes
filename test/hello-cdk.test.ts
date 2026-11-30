import * as cdk from 'aws-cdk-lib/core';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { HelloCdkStack } from '../lib/hello-cdk-stack';

// Se sintetiza el stack una sola vez y se revisa la plantilla de
// CloudFormation resultante. No se necesita una cuenta de AWS.
const app = new cdk.App();
const stack = new HelloCdkStack(app, 'TestStack');
const template = Template.fromStack(stack);

describe('Parte 1: Lambda del tutorial', () => {
  test('crea una función Lambda en Node.js 24 que responde Hello CDK!', () => {
    template.hasResourceProperties('AWS::Lambda::Function', {
      Runtime: 'nodejs24.x',
      Handler: 'index.handler',
      Code: { ZipFile: Match.stringLikeRegexp('Hello CDK!') },
    });
  });

  test('expone la función con una Function URL sin autenticación', () => {
    template.hasResourceProperties('AWS::Lambda::Url', {
      AuthType: 'NONE',
    });
  });

  test('publica la URL como salida del stack', () => {
    template.hasOutput('myFunctionUrlOutput', {});
  });
});

describe('Parte 2: bucket S3 con hola.txt', () => {
  test('crea un bucket privado y cifrado', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: Match.objectLike({}),
    });
  });

  test('el bucket se elimina con cdk destroy', () => {
    template.hasResource('AWS::S3::Bucket', {
      DeletionPolicy: 'Delete',
      UpdateReplacePolicy: 'Delete',
    });
    // Custom resource que vacía el bucket antes de borrarlo
    template.resourceCountIs('Custom::S3AutoDeleteObjects', 1);
  });

  test('despliega el archivo en el bucket como texto plano', () => {
    template.resourceCountIs('Custom::CDKBucketDeployment', 1);
    template.hasResourceProperties('Custom::CDKBucketDeployment', {
      DestinationBucketName: Match.anyValue(),
      SystemMetadata: { 'content-type': 'text/plain; charset=utf-8' },
    });
  });

  test('publica el nombre del bucket y la ruta del archivo', () => {
    template.hasOutput('BucketNameOutput', {});
    template.hasOutput('HolaMundoS3UriOutput', {});
  });
});
