import { Code, Runtime, Function } from 'aws-cdk-lib/aws-lambda';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import { Queue } from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as cdk from 'aws-cdk-lib';


export class CdkPizzeriaEsStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    //SQS queues
    const pendingOrdersQueue=new Queue(this,'PedingOrdersQueue',{})
    const sendOrdersQueue=new Queue(this,'SendOrdersQueue',{})

    //Functions
    const newOrderFunction = new Function(this, 'NewOrderFunction', {
      runtime: Runtime.NODEJS_22_X,
      handler: 'handler.newOrder',
      code: Code.fromAsset('lib/functions'),
      environment:{
        PENDING_ORDERS_QUEUE_URL:pendingOrdersQueue.queueUrl,
      }
    });

    //Permiso de neworder
    pendingOrdersQueue.grantSendMessages(newOrderFunction);

    const getOrderFunction = new Function(this, 'GetOrderFunction', {
      runtime: Runtime.NODEJS_22_X,
      handler: 'handler.getOrder',
      code: Code.fromAsset('lib/functions'),
    });

    const prepOrderFunction = new Function(this, 'PrepOrderFuntion', {
      runtime: Runtime.NODEJS_22_X,
      handler: 'handler.prepOrder',
      code: Code.fromAsset('lib/functions'),
    });
    //ejecucion de lambda que recibe la cola
    prepOrderFunction.addEventSource(new SqsEventSource(
      pendingOrdersQueue,{
        batchSize:  1
      }
    ))
    const sendOrderFunction= new Function(this,'SendOrderFunction',{
      runtime: Runtime.NODEJS_22_X,
      handler:'handler.sendOrder',
      code: Code.fromAsset('lib/functions'),
      environment:{
        SENDING_ORDERS_QUEUE_URL:sendOrdersQueue.queueUrl,
      }
    })
    //Permiso de send order
    sendOrdersQueue.grantSendMessages(sendOrderFunction);



    //Api Gateway
    const api = new apigateway.RestApi(this, "PizzeriaApi", {
      restApiName: 'Pizzeria Service'
    })
    //crear orden
    const orderResource = api.root.addResource('order');
    orderResource.addMethod('POST', new apigateway.LambdaIntegration(newOrderFunction));
    //obtener orden
    orderResource.addResource('{orderId}').addMethod('GET', new apigateway.LambdaIntegration(getOrderFunction));
  }
}
