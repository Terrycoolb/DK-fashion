const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PRODUCTS_FILE = path.join(ROOT, 'products.json');
const UPLOADS_DIR = path.join(ROOT, 'uploads');
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif'
};
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif'
};

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function readProducts() {
  return JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8')).map((product) => ({
    ...product,
    stock: Number.isFinite(Number(product.stock)) ? Number(product.stock) : 0
  }));
}

function writeProducts(products) {
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2) + '\n');
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  response.end(JSON.stringify(payload));
}

function collectBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_IMAGE_SIZE + 1024 * 100) {
        reject(new Error('Upload is too large.'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function parseMultipart(body, contentType) {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundaryMatch) throw new Error('Invalid multipart form.');

  const boundary = `--${boundaryMatch[1] || boundaryMatch[2]}`;
  const parts = body.toString('latin1').split(boundary).slice(1, -1);
  const fields = {};
  let image;

  parts.forEach((part) => {
    const separator = part.indexOf('\r\n\r\n');
    if (separator === -1) return;
    const headers = part.slice(0, separator);
    const content = part.slice(separator + 4, part.length - 2);
    const disposition = headers.match(/name="([^"]+)"(?:;\s*filename="([^"]*)")?/i);
    if (!disposition) return;

    const name = disposition[1];
    if (name === 'image') {
      const typeMatch = headers.match(/Content-Type:\s*([^\r\n]+)/i);
      image = { filename: disposition[2], type: typeMatch?.[1]?.trim(), data: Buffer.from(content, 'latin1') };
    } else if (name === 'sizes') {
      fields.sizes = fields.sizes || [];
      fields.sizes.push(content);
    } else {
      fields[name] = content;
    }
  });

  return { fields, image };
}

function validateProduct(input, image) {
  const name = String(input.name || '').trim();
  const category = String(input.category || '').trim();
  const description = String(input.description || '').trim();
  const price = Number(input.price);
  const stock = Number(input.stock);
  const sizes = Array.isArray(input.sizes)
    ? input.sizes.map((size) => String(size).trim()).filter(Boolean)
    : [];

  if (!name || !category || !description || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0 || !sizes.length || !image?.filename) {
    return { error: 'Name, category, price, stock, image, description, and at least one size are required.' };
  }
  if (!IMAGE_TYPES[image.type]) {
    return { error: 'Image must be a JPG, PNG, WEBP, or GIF file.' };
  }
  if (image.data.length > MAX_IMAGE_SIZE) {
    return { error: 'Image must be smaller than 5 MB.' };
  }

  const imageName = `${crypto.randomUUID()}${IMAGE_TYPES[image.type]}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, imageName), image.data);

  return {
    value: {
      id: crypto.randomUUID(),
      name,
      category,
      price: Math.round(price * 100) / 100,
      stock,
      image: `/uploads/${imageName}`,
      description,
      sizes: [...new Set(sizes)]
    }
  };
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

  if (requestUrl.pathname === '/api/products' && request.method === 'GET') {
    return sendJson(response, 200, readProducts());
  }

  if (requestUrl.pathname === '/api/products' && request.method === 'POST') {
    try {
      const body = await collectBody(request);
      const parsed = parseMultipart(body, request.headers['content-type'] || '');
      const result = validateProduct(parsed.fields, parsed.image);
      if (result.error) return sendJson(response, 400, { error: result.error });

      const products = readProducts();
      products.push(result.value);
      writeProducts(products);
      return sendJson(response, 201, result.value);
    } catch (error) {
      return sendJson(response, 400, { error: error.message || 'Unable to upload product.' });
    }
  }

  const deleteMatch = requestUrl.pathname.match(/^\/api\/products\/([^/]+)$/);
  if (deleteMatch && request.method === 'DELETE') {
    const products = readProducts();
    const product = products.find((item) => item.id === decodeURIComponent(deleteMatch[1]));
    if (!product) return sendJson(response, 404, { error: 'Product not found.' });

    writeProducts(products.filter((item) => item.id !== product.id));
    if (product.image.startsWith('/uploads/')) {
      const imagePath = path.join(ROOT, product.image);
      if (imagePath.startsWith(UPLOADS_DIR) && fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
    }
    return sendJson(response, 200, { message: `${product.name} was removed.` });
  }

  if (request.method !== 'GET') {
    response.writeHead(405);
    return response.end('Method not allowed');
  }

  const requestedPath = requestUrl.pathname === '/' ? '/index.html' : requestUrl.pathname;
  const filePath = path.normalize(path.join(ROOT, requestedPath));
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    response.writeHead(404);
    return response.end('Not found');
  }

  response.writeHead(200, { 'Content-Type': MIME_TYPES[path.extname(filePath)] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(response);
});

server.listen(PORT, () => {
  console.log(`DK Fashion is running at http://localhost:${PORT}`);
});