// ==============================================================================
// CasaFarma — Smoke test da camada de dados (PostgreSQL)
// ==============================================================================
// Executar com a BD de desenvolvimento a correr:
//   bun run db:smoke
// ==============================================================================

import { db } from '../lib/db';
import { prisma } from '../lib/db/client';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Asserção falhou: ${message}`);
}

async function main() {
  const admin = await db.user.findByEmailOrPhone('admin@casafarma.ao');
  assert(admin?.role === 'ADMIN', 'login do admin por e-mail');

  const customerByPhone = await db.user.findByEmailOrPhone('+244 933 555 666');
  assert(customerByPhone?.email === 'utente@casafarma.ao', 'login por telefone normalizado');

  const products = await db.product.listActiveWithPharmacy();
  assert(products.length >= 10, 'catálogo ativo com farmácias aprovadas');
  assert(products.every((p) => p.pharmacy.statusVerificacao === 'APPROVED'), 'apenas farmácias aprovadas');

  const zones = await db.deliveryZone.listActive();
  assert(zones.length >= 5, 'zonas de entrega semeadas na BD');

  const product = products[0];
  const stockBefore = product.stock;

  assert(await db.product.decrementStock(product.id, 2), 'decremento atómico de stock');
  let current = await db.product.findById(product.id);
  assert(current?.stock === stockBefore - 2, 'stock decrementado');

  assert(await db.product.incrementStock(product.id, 2), 'reposição atómica de stock');
  current = await db.product.findById(product.id);
  assert(current?.stock === stockBefore, 'stock reposto');

  const customer = customerByPhone!;
  const order = await db.order.create({
    orderNumber: `SMOKE-${Date.now()}`,
    customerId: customer.id,
    customerName: customer.fullName,
    customerPhone: customer.phone,
    pharmacyId: product.pharmacyId,
    status: 'PENDING',
    requiresPrescription: false,
    subtotal: product.price,
    deliveryFee: 0,
    totalAmount: product.price,
    deliveryType: 'STORE_PICKUP',
    shippingProvince: 'Luanda',
    shippingMunicipality: 'Luanda',
    shippingDistrict: 'Maianga',
    shippingStreet: 'Balcão',
    shippingReferencePoint: 'Teste',
    paymentMethod: 'CASH_ON_DELIVERY',
    items: [
      {
        id: `smoke-item-${Date.now()}`,
        orderId: '',
        productId: product.id,
        productName: product.name,
        dosage: product.dosage,
        presentation: product.presentation,
        unitPrice: product.price,
        quantity: 1,
        requiresPrescription: product.requiresPrescription,
        subtotal: product.price,
      },
    ],
  });

  assert(order.items.length === 1, 'encomenda criada com itens');
  assert(order.trackingHistory?.[0]?.label === 'Pedido Recebido', 'histórico inicial');

  // Reservar stock manualmente para simular um checkout já efetuado.
  assert(await db.product.decrementStock(product.id, 1), 'reserva de stock da encomenda');

  const cancelled = await db.order.cancelOrder(order.id, 'Smoke test');
  assert(cancelled.success, 'cancelamento da encomenda');

  const afterCancel = await db.product.findById(product.id);
  assert(afterCancel?.stock === stockBefore, 'stock reposto no cancelamento');

  const cancelledOrder = await db.order.findById(order.id);
  assert(cancelledOrder?.status === 'CANCELLED', 'estado CANCELLED persistido');
  assert(
    cancelledOrder.trackingHistory?.some((step) => step.status === 'CANCELLED'),
    'histórico de cancelamento persistido'
  );

  assert(await db.order.delete(order.id), 'limpeza da encomenda de teste');

  // Smoke test do livro de endereços (V1-012)
  const initialAddresses = await db.address.listByUser(customer.id);
  const testAddress = await db.address.create({
    userId: customer.id,
    label: 'Smoke Test',
    province: 'Luanda',
    municipality: 'Maianga',
    districtOrBairro: 'Alvalade',
    street: 'Rua Comandante Gika, nº 10',
    referencePoint: 'Teste automatizado',
    isDefault: false,
  });
  assert(testAddress.id.length > 0, 'morada criada na BD');
  const updatedAddress = await db.address.update(testAddress.id, customer.id, {
    label: 'Smoke Test Editada',
  });
  assert(updatedAddress?.label === 'Smoke Test Editada', 'morada atualizada na BD');
  assert(await db.address.delete(testAddress.id, customer.id), 'limpeza da morada de teste');
  const finalAddresses = await db.address.listByUser(customer.id);
  assert(finalAddresses.length === initialAddresses.length, 'contagem de moradas preservada');

  console.log('Smoke test da camada de dados: OK');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
