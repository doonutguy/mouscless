package com.doonutguy.smallupdate;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.MappedByteBuffer;
import java.nio.channels.FileChannel;
import java.util.zip.GZIPInputStream;

/**
 * Applies a patch made by .github/make-patch.py: the bsdiff format, but packed
 * with gzip, because Android can't read bzip2.
 *
 * <p>A patch is a list of steps. Each one says: take so many bytes of the old
 * file and add these differences, then insert so many new bytes, then move to
 * another place in the old file. Plain Java, so tests/patch.test.ts can run it.
 */
public final class Patch {
  private static final byte[] MAGIC = {'M', 'S', 'P', 'A', 'T', 'C', 'H', '1'};
  private static final int HEADER = 32;

  private Patch() {}

  /** Never writes more than `size` bytes. The caller still has to check the result's fingerprint. */
  public static void apply(File old, File patch, File target, long size) throws IOException {
    long stepsLength;
    long addLength;
    try (DataInputStream head = new DataInputStream(new FileInputStream(patch))) {
      byte[] magic = new byte[MAGIC.length];
      head.readFully(magic);
      if (!java.util.Arrays.equals(magic, MAGIC)) throw new IOException("Not a patch");
      stepsLength = head.readLong();
      addLength = head.readLong();
      if (head.readLong() != size) throw new IOException("The patch makes a file of another size");
    }
    if (stepsLength < 0 || addLength < 0 || stepsLength > patch.length() || addLength > patch.length()) throw new IOException("The patch is damaged");

    byte[] piece = new byte[64 * 1024];
    byte[] before = new byte[piece.length];
    try (FileInputStream oldStream = new FileInputStream(old);
        FileChannel channel = oldStream.getChannel();
        DataInputStream steps = new DataInputStream(open(patch, HEADER, stepsLength));
        InputStream add = open(patch, HEADER + stepsLength, addLength);
        InputStream insert = open(patch, HEADER + stepsLength + addLength, Long.MAX_VALUE);
        OutputStream out = new BufferedOutputStream(new FileOutputStream(target), piece.length)) {
      MappedByteBuffer source = channel.map(FileChannel.MapMode.READ_ONLY, 0, channel.size());
      long written = 0;
      long at = 0;
      while (written < size) {
        long addCount = steps.readLong();
        long insertCount = steps.readLong();
        long move = steps.readLong();
        long left = size - written;
        if (addCount < 0 || insertCount < 0 || addCount > left || insertCount > left - addCount) {
          throw new IOException("The patch is damaged");
        }
        if (at < 0 || at + addCount > source.capacity()) throw new IOException("The patch is for another version");
        source.position((int) at);
        for (long todo = addCount; todo > 0; ) {
          int count = (int) Math.min(todo, piece.length);
          readFully(add, piece, count);
          source.get(before, 0, count);
          for (int i = 0; i < count; i++) piece[i] += before[i];
          out.write(piece, 0, count);
          todo -= count;
        }
        for (long todo = insertCount; todo > 0; ) {
          int count = (int) Math.min(todo, piece.length);
          readFully(insert, piece, count);
          out.write(piece, 0, count);
          todo -= count;
        }
        written += addCount + insertCount;
        at += addCount + move;
      }
    }
  }

  private static InputStream open(File file, long from, long length) throws IOException {
    FileInputStream stream = new FileInputStream(file);
    try {
      stream.getChannel().position(from);
      return new BufferedInputStream(new GZIPInputStream(new Part(stream, length), 32 * 1024), 32 * 1024);
    } catch (IOException e) {
      stream.close();
      throw e;
    }
  }

  private static void readFully(InputStream in, byte[] into, int count) throws IOException {
    for (int done = 0; done < count; ) {
      int read = in.read(into, done, count - done);
      if (read < 0) throw new EOFException("The patch is cut off");
      done += read;
    }
  }

  /** The three packed parts sit behind each other in one file. This ends each one where it should. */
  private static final class Part extends FilterInputStream {
    private long left;

    Part(InputStream in, long length) {
      super(in);
      left = length;
    }

    @Override
    public int read() throws IOException {
      if (left <= 0) return -1;
      int value = super.read();
      if (value >= 0) left--;
      return value;
    }

    @Override
    public int read(byte[] into, int offset, int count) throws IOException {
      if (left <= 0) return -1;
      int read = super.read(into, offset, (int) Math.min(count, left));
      if (read > 0) left -= read;
      return read;
    }

    @Override
    public int available() throws IOException {
      return (int) Math.min(super.available(), left);
    }
  }
}
